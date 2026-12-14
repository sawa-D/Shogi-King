// 対局を進める仕組み（カスタムフック）
// 「状態」と「タップされたときに何をするか」をここにまとめ、画面の部品は表示だけを担当する
import { useState, useEffect } from 'react';
import { Engine, Cpu, CARDS, newGame } from './game';
import { describeAll } from './describe';
import { playSe, playBgm, stopBgm, haptic } from './sound';
import { effectsFor } from './effects';

export const ME = 0;   // 自分（下側）
export const CPU = 1;  // CPU（上側）

// 状態のコピーを作る
// エンジンの apply() は state を直接書き換える。React は「別の物」になったときだけ画面を描き直すので、
// コピーを書き換えてから setState に渡す
const clone = state => JSON.parse(JSON.stringify(state));
const same = (a, b) => a.r === b.r && a.c === b.c;
const LOG_MAX = 30;   // 記録しておく文章の数
// 自分が先手のとき、対局の最初に出す「YOUR TURN」
const startBanner = () => ({ id: `start-${Date.now()}`, text: 'YOUR TURN', kind: 'turn' });

export function useGame(first = 0, myDeck) {
  const [state, setState] = useState(() => newGame(first, myDeck));   // 対局の状態
  const [sel, setSel] = useState(null);           // 選んでいる駒やカード（と、行けるマス）
  const [message, setMessage] = useState('');     // 今の操作の説明
  const [log, setLog] = useState([]);             // 起きたことの記録（新しい順）
  const [fx, setFx] = useState([]);               // 表示中の演出
  const [shake, setShake] = useState(null);       // 盤面の揺れ { key, strength }
  const [banner, setBanner] = useState(() => first === ME ? startBanner() : null);   // 中央の文字

  const myTurn = !state.over && state.cur === ME;
  const reapTargets = myTurn ? Engine.reapTargets(state) : [];

  // 記録に足す（新しいものを先頭に）
  // setLog(old => ...) の形にすると、「その時点の最新の log」を受け取って新しい log を作れる
  function addLog(events) {
    const lines = describeAll(events).reverse();
    if (lines.length) setLog(old => [...lines, ...old].slice(0, LOG_MAX));
  }

  // 出来事に合わせて、音と振動を出す（自分の操作でも CPU の操作でも）
  function playEventSounds(events) {
    for (const ev of events) {
      if (ev.type === 'move' || ev.type === 'launch' || (ev.type === 'command' && ev.card === 'soukougeki')) playSe('move');
      if ((ev.type === 'move' || ev.type === 'launch') && ev.captured) haptic.hit();
      if (ev.type === 'gekika') { playSe('gekika'); playBgm('bgmGekika'); }
      if (ev.type === 'gameOver') {
        stopBgm();
        if (ev.winner === ME) haptic.win(); else haptic.lose();
      }
    }
  }

  // 出来事に合わせて演出を出す
  function showEffects(events) {
    const e = effectsFor(events, ME);
    if (e.fx.length) setFx(old => [...old, ...e.fx]);
    if (e.shake) setShake(old => ({ key: (old ? old.key : 0) + 1, strength: e.shake }));
    if (e.banner) setBanner(e.banner);
  }
  // 演出が終わったら一覧から消す
  const removeFx = id => setFx(old => old.filter(e => e.id !== id));
  // 消え終わった文字が今の文字と同じときだけ消す（その間に新しい文字が出ていたら、そちらは残す）
  const clearBanner = id => setBanner(b => (b && b.id === id ? null : b));

  function clearSel() {
    setSel(null);
    setMessage('');
  }

  // 操作（データ）をエンジンに渡して反映する
  function dispatch(action) {
    const next = clone(state);
    const res = Engine.apply(next, { ...action, p: ME }, Date.now());
    if (!res.ok) { setMessage(res.error); return; }
    setState(next);
    clearSel();
    addLog(res.events);
    playEventSounds(res.events);
    showEffects(res.events);
  }

  // CPU の番になったら、少し待ってから1手ずつ指す
  // useEffect … 「state が変わった後に」実行したい処理を書く場所
  useEffect(() => {
    if (state.over || state.cur !== CPU) return;
    const timer = setTimeout(() => {
      const next = clone(state);
      const action = Cpu.nextAction(clone(state), CPU);
      const res = Engine.apply(next, action, Date.now());
      if (!res.ok) Engine.forfeit(next, CPU, 'resign');   // 念のため（ふつうは起きない）
      setState(next);   // state が変わる → この useEffect がもう一度動く → 次の1手
      if (res.ok) { addLog(res.events); playEventSounds(res.events); showEffects(res.events); }
    }, 600);
    return () => clearTimeout(timer);   // 片付け：待っている間に対局が変わったら取り消す
  }, [state]);

  // マスをタップしたとき
  function onCellPress(r, c) {
    if (!myTurn) return;

    // 死神：ターン終了時に破壊する相手の駒を選ぶ
    if (state.phase === 'reap') {
      if (reapTargets.some(t => same(t, { r, c }))) dispatch({ type: 'reap', target: { r, c } });
      return;
    }

    // 選んでいる駒やカードの「行き先・対象」をタップした
    const t = sel && sel.targets.find(t => same(t, { r, c }));
    if (t) {
      if (sel.type === 'piece') {
        dispatch({ type: t.launch ? 'launch' : 'move', from: { r: sel.r, c: sel.c }, to: { r, c } });
      } else if (sel.kind === 'piece') {
        dispatch({ type: 'summon', cardId: sel.cardId, r, c });
      } else {
        pickTarget(r, c);
      }
      return;
    }

    // それ以外：駒を選び直す
    const piece = state.board[r][c];
    clearSel();
    if (!piece) return;
    const d = CARDS[piece.type];
    if (piece.owner !== ME) { setMessage(`相手の${d.name}（${d.desc}）`); return; }

    const block = Engine.moveBlock(state, ME, r, c);
    if (block) { setMessage(block); return; }
    const targets = [...Engine.movesFor(state.board, r, c), ...Engine.launchesFor(state.board, r, c)];
    setSel({ type: 'piece', r, c, targets });
    haptic.tap();
    setMessage(targets.length ? `${d.name}（${d.desc}）` : `${d.name}：動ける場所がありません`);
  }

  // 指令カードの対象を1つ選んだ（突風のように2つ選ぶものもある）
  function pickTarget(r, c) {
    const d = CARDS[sel.key];
    const picks = [...sel.picks, { r, c }];
    const nextTarget = d.targets[picks.length];
    if (nextTarget) {
      // まだ選ぶものがある → 次の対象の候補を出す
      setSel({ ...sel, picks, targets: Engine.cmdTargets(state, ME, sel.key, picks) });
      setMessage(`【${d.name}】${nextTarget.label}`);
    } else {
      dispatch({ type: 'command', cardId: sel.cardId, picks });
    }
  }

  // 手札のカードをタップしたとき
  function onCardPress(cardId) {
    if (!myTurn) return;
    if (sel && sel.type === 'card' && sel.cardId === cardId) { clearSel(); return; }  // もう一度押したら取り消し
    clearSel();

    const card = Engine.findCard(state, ME, cardId);
    const d = CARDS[card.key];
    const base = { type: 'card', cardId, key: card.key, kind: d.kind };

    // 駒カード：出すマスを選ぶ
    if (d.kind === 'piece') {
      const block = Engine.summonBlock(state, ME, cardId);
      if (block) { setMessage(block); return; }
      setSel({ ...base, targets: Engine.summonTargets(state, ME) });
      haptic.tap();
      setMessage(state.ambush
        ? `${d.name}（${d.desc}）を伏兵として出すマスを選んでください（陣以外）`
        : `${d.name}（${d.desc}）を出すマスを選んでください`);
      return;
    }

    // 指令カード
    const block = Engine.cmdBlock(state, ME, cardId);
    if (block) { setMessage(block); return; }
    if (d.targets) {
      // 対象を選ぶ指令（落雷・撤退・突風など）
      setSel({ ...base, picks: [], targets: Engine.cmdTargets(state, ME, card.key, []) });
      haptic.tap();
      setMessage(`【${d.name}】${d.desc}\n→ ${d.targets[0].label}`);
    } else {
      // 対象のない指令（補給・進軍など）：「使う」ボタンで確定する
      setSel({ ...base, targets: [], confirm: true });
      haptic.tap();
      setMessage(`【${d.name}】${d.desc}`);
    }
  }

  // 「使う」ボタン
  const confirmCommand = () => dispatch({ type: 'command', cardId: sel.cardId });

  // 動かせる駒がないときだけ使えるパス
  const canPass = myTurn && state.phase === 'main' && !Engine.hasLegalMove(state, ME);
  const pass = () => dispatch({ type: 'endTurn' });

  function restart() {
    setState(newGame(first, myDeck));
    clearSel();
    setLog([]);
    setFx([]);
    setBanner(first === ME ? startBanner() : null);
    playBgm('bgmGame');   // 激化の曲になっていても、ふつうの曲に戻す
  }

  return {
    state, sel, message, log, myTurn, reapTargets, canPass,
    fx, shake, banner, removeFx, clearBanner,
    onCellPress, onCardPress, confirmCommand, pass, restart,
  };
}
