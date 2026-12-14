// タップの係：駒やカードを選んで、操作（action）を作る
// CPU 戦とオンライン対戦の両方で使う。作った操作は send に渡すだけで、
// その先（自分の端末で反映する／サーバーへ送る）は使う側が決める
//   state   … 対局の状態（オンラインでは、サーバーから届いた「自分に見せてよい情報」）
//   me      … 自分の席（0 か 1）
//   enabled … 操作してよいか（オンラインで通信中・送信中は false）
//   send    … 操作を渡す関数。失敗したら理由の文字を返す（成功なら null）
import { useState, useEffect } from 'react';
import { Engine, CARDS } from './game';
import { haptic } from './sound';

const same = (a, b) => a.r === b.r && a.c === b.c;

export function useInput({ state, me, enabled, send }) {
  const [sel, setSel] = useState(null);         // 選んでいる駒やカード（と、行けるマス）
  const [message, setMessage] = useState('');   // 今の操作の説明

  const myTurn = !!state && enabled && !state.over && state.cur === me;
  const reapTargets = myTurn ? Engine.reapTargets(state) : [];

  // 手番が変わったら、選んでいたものを取り消す
  useEffect(() => { setSel(null); }, [state && state.cur, state && state.turn]);

  function clearSel() {
    setSel(null);
    setMessage('');
  }

  // 操作を渡す
  function dispatch(action) {
    clearSel();
    const error = send(action);
    if (error) setMessage(error);
  }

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
    if (piece.owner !== me) { setMessage(`相手の${d.name}（${d.desc}）`); return; }

    const block = Engine.moveBlock(state, me, r, c);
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
      setSel({ ...sel, picks, targets: Engine.cmdTargets(state, me, sel.key, picks) });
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

    const card = Engine.findCard(state, me, cardId);
    if (!card) return;
    const d = CARDS[card.key];
    const base = { type: 'card', cardId, key: card.key, kind: d.kind };

    // 駒カード：出すマスを選ぶ
    if (d.kind === 'piece') {
      const block = Engine.summonBlock(state, me, cardId);
      if (block) { setMessage(block); return; }
      setSel({ ...base, targets: Engine.summonTargets(state, me) });
      haptic.tap();
      setMessage(state.ambush
        ? `${d.name}（${d.desc}）を伏兵として出すマスを選んでください（陣以外）`
        : `${d.name}（${d.desc}）を出すマスを選んでください`);
      return;
    }

    // 指令カード
    const block = Engine.cmdBlock(state, me, cardId);
    if (block) { setMessage(block); return; }
    if (d.targets) {
      // 対象を選ぶ指令（落雷・撤退・突風など）
      setSel({ ...base, picks: [], targets: Engine.cmdTargets(state, me, card.key, []) });
      setMessage(`【${d.name}】${d.desc}\n→ ${d.targets[0].label}`);
    } else {
      // 対象のない指令（補給・進軍など）：「使う」ボタンで確定する
      setSel({ ...base, targets: [], confirm: true });
      setMessage(`【${d.name}】${d.desc}`);
    }
    haptic.tap();
  }

  return {
    sel, message, setMessage, myTurn, reapTargets, clearSel,
    onCellPress, onCardPress,
    confirmCommand: () => dispatch({ type: 'command', cardId: sel.cardId }),   // 「使う」ボタン
    // 動かせる駒がないときだけ使えるパス
    canPass: myTurn && state.phase === 'main' && !Engine.hasLegalMove(state, me),
    pass: () => dispatch({ type: 'endTurn' }),
  };
}
