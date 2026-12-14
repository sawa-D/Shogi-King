// オンライン対戦を進める仕組み（カスタムフック）
// - ルームを作る／ルームコードで参加する
// - ランダムマッチ：待合室（/match/ws）で相手を探し、見つかったら案内されたルームにつなぐ
// - 操作はサーバーへ送り、サーバーから届いた盤面（自分に見せてよい情報だけ）を表示する
// - 通信が切れたら自動でつなぎ直す（60秒以内に戻れば続きから）
//
// サーバーとのやりとり（WebSocket）：
//   送る： hello（名前・端末ID・デッキ）／action（操作）／rematch（再戦）／leave（抜ける）
//   届く： state（盤面と出来事）／error（エラー）／closed（ルームが閉じられた）
// 待合室とのやりとり：
//   送る： find（合言葉）
//   届く： searching（さがし中）／matched（ルームコード）／error（合言葉が違う など）
import { useState, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { SERVER, WS_SERVER, loadPid, saveName } from './online';
import { loadPlayDeck } from './storage';
import { useInput } from './useInput';
import { useEvents } from './useEvents';
import { playBgm, stopBgm } from './sound';

// これらの番号で切れたときは、つなぎ直さない（期限切れ・満員・ルームがない・デッキが不正）
const NO_RETRY = [4001, 4003, 4004, 4005];

export function useOnline() {
  // ---- 画面に出す情報（state） ----
  // phase … 'menu'（名前とコードの入力）/ 'creating'（ルームを作成中）/ 'joining'（参加中）
  //         / 'waiting'（相手を待っている）/ 'searching'（ランダムマッチで相手をさがしている）/ 'game'（対局中・対局後）
  const [phase, setPhase] = useState('menu');
  const [menuMessage, setMenuMessage] = useState('');
  const [code, setCode] = useState(null);       // ルームコード
  const [room, setRoom] = useState(null);       // ルームの様子（名前・接続状態・再戦の希望など）
  const [view, setView] = useState(null);       // 盤面（自分に見せてよい情報だけ）
  const [offset, setOffset] = useState(0);      // サーバーの時計 − 端末の時計
  const [pending, setPending] = useState(false); // 操作を送って、返事を待っている
  const [netOk, setNetOk] = useState(false);    // 今つながっているか
  const [searchStart, setSearchStart] = useState(0);  // ランダムマッチでさがし始めた時刻
  const [authError, setAuthError] = useState(false);  // 合言葉が通らなかった（アカウントが消えている）

  // ---- 画面に出さない情報（ref） ----
  // 通信の処理（onmessage など）は、つないだときに1回だけ登録する。
  // そのとき state を使うと「登録したときの古い値」のままになるので、変わり続けるものは ref に入れる
  const ws = useRef(null);
  const codeRef = useRef(null);
  const leaving = useRef(false);
  const retry = useRef(0);
  const retryTimer = useRef(null);
  const hello = useRef(null);     // 送る名前・端末ID・デッキ
  const viewRef = useRef(null);
  const lobby = useRef(null);     // 待合室との接続
  const account = useRef(null);   // ランダムマッチで使うアカウント（{ id, token, name }）

  const me = room ? room.you : 0;
  const names = [0, 1].map(i => (room && room.players[i] ? room.players[i].name : '相手'));
  const events = useEvents(me, names);

  // 操作をサーバーへ送る（反映はサーバーの返事が届いてから）
  function send(action) {
    if (!ws.current || ws.current.readyState !== 1) return '接続が切れています。再接続を待ってください';
    ws.current.send(JSON.stringify({ t: 'action', action }));
    setPending(true);
    return null;
  }
  const input = useInput({ state: view, me, enabled: netOk && !pending, send });

  // ---- サーバーから届いたメッセージ ----
  function onMessage(m) {
    if (m.t === 'error') {
      setPending(false);
      if (['notfound', 'full', 'deck'].includes(m.code)) { backToMenu(m.message); return; }
      if (viewRef.current) input.setMessage(m.message);
      else setMenuMessage(m.message);
      return;
    }
    if (m.t === 'closed') {
      // ランダムマッチで相手が来なかった → 自動でさがし直す
      if (m.code === 'nomatch' && account.current && !viewRef.current) { findMatch(account.current); return; }
      backToMenu(m.message || 'ルームが閉じられました');
      return;
    }
    if (m.t !== 'state') return;

    setRoom(m.room);
    setOffset(m.now - Date.now());
    if (!m.view) { setPhase('waiting'); return; }   // まだ相手が来ていない

    const you = m.room.you;
    const nm = m.room.players.map(p => p.name);
    const started = m.events.some(e => e.type === 'start');   // 対局が始まった（再戦も）
    const firstView = !viewRef.current;                        // この画面で初めて盤面が届いた（＝再接続）
    if (started || firstView) {
      events.reset();
      input.clearSel();
      if (!started) events.addLines(['対局に再接続しました']);
      if (!m.view.over) playBgm(m.view.players.some(p => p.gekika) ? 'bgmGekika' : 'bgmGame');
    }
    viewRef.current = m.view;
    setView(m.view);
    setPhase('game');
    setPending(false);
    // 席と名前は、今届いたものを使う（state の me・names はまだ古いことがあるため）
    events.handleEvents(m.events, { me: you, names: nm });
  }
  // 「いちばん新しい onMessage」を ref に入れておき、通信の処理からはこれを呼ぶ
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  // ---- 接続 ----
  function connect(roomCode) {
    clearTimeout(retryTimer.current);
    closeSocket();
    codeRef.current = roomCode;
    leaving.current = false;
    const sock = new WebSocket(`${WS_SERVER}/rooms/${roomCode}/ws`);
    ws.current = sock;
    sock.onopen = () => {
      if (ws.current !== sock) return;   // もう新しい接続に替わっていたら何もしない
      retry.current = 0;
      setNetOk(true);
      sock.send(JSON.stringify({ t: 'hello', ...hello.current }));
    };
    sock.onmessage = e => {
      if (ws.current === sock) onMessageRef.current(JSON.parse(e.data));
    };
    sock.onclose = e => {
      if (ws.current !== sock) return;
      ws.current = null;
      setNetOk(false);
      setPending(false);
      if (leaving.current || NO_RETRY.includes(e.code)) return;
      scheduleReconnect();
    };
    sock.onerror = () => {};   // エラーのあとは必ず onclose も呼ばれるので、そちらでまとめて扱う
  }

  // 少しずつ間をあけて、つなぎ直す（1秒 → 2秒 → 4秒 → 5秒 → 5秒 …）
  function scheduleReconnect() {
    if (!codeRef.current || leaving.current) return;
    clearTimeout(retryTimer.current);
    const delay = Math.min(1000 * 2 ** retry.current, 5000);
    retry.current++;
    retryTimer.current = setTimeout(() => {
      if (!ws.current && codeRef.current && !leaving.current) connect(codeRef.current);
    }, delay);
  }

  function closeSocket() {
    const old = ws.current;
    ws.current = null;
    if (old) { try { old.close(); } catch (e) {} }
  }

  // 自分から抜ける（対局中なら降参になる）
  function leave() {
    leaving.current = true;
    clearTimeout(retryTimer.current);
    const sock = ws.current;
    ws.current = null;
    if (sock) {
      try { sock.send(JSON.stringify({ t: 'leave' })); } catch (e) {}
      setTimeout(() => { try { sock.close(); } catch (e) {} }, 100);   // leave が届くよう、少し待ってから閉じる
    }
    codeRef.current = null;
    setNetOk(false);
  }

  function closeLobby() {
    const old = lobby.current;
    lobby.current = null;
    if (old) { try { old.close(); } catch (e) {} }
  }

  function backToMenu(message) {
    closeLobby();
    leave();
    stopBgm();
    viewRef.current = null;
    setView(null);
    setRoom(null);
    setCode(null);
    setPhase('menu');
    setMenuMessage(message || '');
  }

  // 名前・端末ID・デッキを用意する（ランダムマッチでは合言葉も）
  async function prepare(name, token) {
    if (!token) await saveName(name);
    const [pid, deck] = await Promise.all([loadPid(), loadPlayDeck()]);   // 2つを同時に読み込んで、両方終わるまで待つ
    hello.current = { pid, name, deck: deck.cards, ...(token ? { token } : {}) };
  }

  // ---- 画面から呼ぶ操作 ----
  async function create(name) {
    setMenuMessage('');
    setPhase('creating');
    try {
      await prepare(name);
      const res = await fetch(`${SERVER}/rooms`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.code) throw new Error(data.error);
      setCode(data.code);
      connect(data.code);
      setPhase('waiting');
    } catch (e) {
      setPhase('menu');
      setMenuMessage('サーバーにつながりませんでした。通信状態を確かめてください');
    }
  }

  async function join(name, roomCode) {
    setMenuMessage('');
    setPhase('joining');
    await prepare(name);
    setCode(roomCode);
    connect(roomCode);
  }

  // ランダムマッチ：待合室につないで相手をさがす
  async function findMatch(acc) {
    account.current = acc;
    closeLobby();
    leave();                     // 前のルームからは抜ける（対局が終わっていれば何も起きない）
    leaving.current = false;     // これから新しくつなぐので、「抜けた」印は外す
    viewRef.current = null;
    setView(null);
    setRoom(null);
    setCode(null);
    setAuthError(false);
    setMenuMessage('');
    setPhase('searching');
    setSearchStart(Date.now());
    await prepare(acc.name, acc.token);

    const sock = new WebSocket(`${WS_SERVER}/match/ws`);
    lobby.current = sock;
    sock.onopen = () => sock.send(JSON.stringify({ t: 'find', token: acc.token }));
    sock.onmessage = e => {
      if (lobby.current !== sock) return;
      const m = JSON.parse(e.data);
      if (m.t === 'matched') {
        lobby.current = null;
        setCode(m.code);
        setPhase('joining');
        connect(m.code);
      }
      if (m.t === 'error') {
        lobby.current = null;
        if (m.code === 'auth') setAuthError(true);
        backToMenu(m.message);
      }
    };
    sock.onclose = () => {
      // 案内される前に切れた（電波が悪い など）→ 少し待ってから、さがし直す
      if (lobby.current !== sock) return;
      lobby.current = null;
      setTimeout(() => { if (account.current && !codeRef.current && !lobby.current && !leaving.current) findMatch(account.current); }, 2000);
    };
    sock.onerror = () => {};
  }

  // さがすのをやめる
  function cancelSearch() {
    account.current = null;
    backToMenu('');
  }

  const rematch = () => { if (ws.current && ws.current.readyState === 1) ws.current.send(JSON.stringify({ t: 'rematch' })); };

  // ---- アプリが前に戻ってきたら、すぐにつなぎ直す ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active' && codeRef.current && !leaving.current && !ws.current) {
        retry.current = 0;
        connect(codeRef.current);
      }
    });
    // 画面を閉じたら、待合室・ルームから抜けて BGM も止める
    return () => { sub.remove(); account.current = null; closeLobby(); leave(); stopBgm(); };
  }, []);

  return {
    phase, menuMessage, code, room, view, me, names, offset, pending, netOk, searchStart, authError,
    input, events, create, join, cancel: () => backToMenu(''), leave, rematch, findMatch, cancelSearch,
  };
}
