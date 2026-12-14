// CPU 戦を進める仕組み（カスタムフック）
// 対局の状態はこの端末だけで持ち、操作はその場でエンジンに反映する
// タップの処理は useInput、出来事の表示は useEvents に任せている（オンライン対戦と共通）
import { useState, useEffect } from 'react';
import { Engine, Cpu, newGame } from './game';
import { useInput } from './useInput';
import { useEvents, turnBanner } from './useEvents';
import { playBgm } from './sound';

export const ME = 0;   // 自分（下側）
export const CPU = 1;  // CPU（上側）
const NAMES = ['あなた', 'CPU'];

// 状態のコピーを作る
// エンジンの apply() は state を直接書き換える。React は「別の物」になったときだけ画面を描き直すので、
// コピーを書き換えてから setState に渡す
const clone = state => JSON.parse(JSON.stringify(state));

export function useGame(first = 0, myDeck) {
  const [state, setState] = useState(() => newGame(first, myDeck));   // 対局の状態
  const events = useEvents(ME, NAMES);

  // 最初の「YOUR TURN」（自分が先手のとき）
  useEffect(() => { if (first === ME) events.setBanner(turnBanner()); }, []);

  // 自分の操作をエンジンに反映する。失敗したら理由を返す
  function send(action) {
    const next = clone(state);
    const res = Engine.apply(next, { ...action, p: ME }, Date.now());
    if (!res.ok) return res.error;
    setState(next);
    events.handleEvents(res.events);
    return null;
  }
  const input = useInput({ state, me: ME, enabled: true, send });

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
      if (res.ok) events.handleEvents(res.events);
    }, 600);
    return () => clearTimeout(timer);   // 片付け：待っている間に対局が変わったら取り消す
  }, [state]);

  // 持ち時間：今の手番の人の時間が切れる時刻に、タイマーをかけておく
  // （手番が変わると state が変わるので、古いタイマーは片付けて、かけ直す）
  useEffect(() => {
    if (state.over) return;
    const at = Engine.timeUpAt(state);   // 時間が切れる時刻（時計が止まっているときは Infinity）
    if (!Number.isFinite(at)) return;
    const timer = setTimeout(() => {
      const next = clone(state);
      const res = Engine.forfeit(next, next.cur, 'timeout');   // 時間切れの人の負け
      setState(next);
      events.handleEvents(res.events);
    }, Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function restart() {
    setState(newGame(first, myDeck));
    input.clearSel();
    events.reset();
    if (first === ME) events.setBanner(turnBanner());
    playBgm('bgmGame');   // 激化の曲になっていても、ふつうの曲に戻す
  }

  return { state, me: ME, names: NAMES, input, events, restart };
}
