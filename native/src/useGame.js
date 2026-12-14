// 対局を進める仕組み（カスタムフック）
// 「状態」と「タップされたときに何をするか」をここにまとめ、画面の部品は表示だけを担当する
import { useState, useEffect } from 'react';
import { Engine, Cpu, CARDS, newGame } from './game';

export const ME = 0;   // 自分（下側）
export const CPU = 1;  // CPU（上側）

// 状態のコピーを作る
// エンジンの apply() は state を直接書き換える。React は「別の物」になったときだけ画面を描き直すので、
// コピーを書き換えてから setState に渡す
const clone = state => JSON.parse(JSON.stringify(state));
const same = (a, b) => a.r === b.r && a.c === b.c;

export function useGame() {
  const [state, setState] = useState(newGame);   // 対局の状態
  const [sel, setSel] = useState(null);           // 選んでいる駒やカード（と、行けるマス）
  const [message, setMessage] = useState('');     // 画面下に出す説明

  const myTurn = !state.over && state.cur === ME;
  const reapTargets = myTurn ? Engine.reapTargets(state) : [];

  // 操作（データ）をエンジンに渡して反映する
  function dispatch(action) {
    const next = clone(state);
    const res = Engine.apply(next, { ...action, p: ME }, Date.now());
    if (!res.ok) { setMessage(res.error); return; }
    setState(next);
    setSel(null);
    setMessage('');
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

    // 選んでいる駒やカードの「行き先」をタップした
    const t = sel && sel.targets.find(t => same(t, { r, c }));
    if (t) {
      if (sel.type === 'card') dispatch({ type: 'summon', cardId: sel.cardId, r, c });
      else dispatch({ type: t.launch ? 'launch' : 'move', from: { r: sel.r, c: sel.c }, to: { r, c } });
      return;
    }

    // それ以外：駒を選び直す
    const piece = state.board[r][c];
    setSel(null);
    if (!piece) { setMessage(''); return; }
    const d = CARDS[piece.type];
    if (piece.owner !== ME) { setMessage(`相手の${d.name}（${d.desc}）`); return; }

    const block = Engine.moveBlock(state, ME, r, c);
    if (block) { setMessage(block); return; }
    const targets = [...Engine.movesFor(state.board, r, c), ...Engine.launchesFor(state.board, r, c)];
    setSel({ type: 'piece', r, c, targets });
    setMessage(targets.length ? `${d.name}（${d.desc}）` : `${d.name}：動ける場所がありません`);
  }

  // 手札のカードをタップしたとき
  function onCardPress(cardId) {
    if (!myTurn) return;
    if (sel && sel.type === 'card' && sel.cardId === cardId) { setSel(null); setMessage(''); return; }  // もう一度押したら取り消し
    setSel(null);

    const card = Engine.findCard(state, ME, cardId);
    const d = CARDS[card.key];
    if (d.kind !== 'piece') { setMessage(`【${d.name}】指令カードは次のステップで使えるようにします`); return; }

    const block = Engine.summonBlock(state, ME, cardId);
    if (block) { setMessage(block); return; }
    setSel({ type: 'card', cardId, targets: Engine.summonTargets(state, ME) });
    setMessage(`${d.name}（${d.desc}）を出すマスを選んでください`);
  }

  // 動かせる駒がないときだけ使えるパス
  const canPass = myTurn && state.phase === 'main' && !Engine.hasLegalMove(state, ME);
  const pass = () => dispatch({ type: 'endTurn' });

  function restart() {
    setState(newGame());
    setSel(null);
    setMessage('');
  }

  return { state, sel, message, myTurn, reapTargets, canPass, onCellPress, onCardPress, pass, restart };
}
