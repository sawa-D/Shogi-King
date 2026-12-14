// 出来事（events）を「見せる」係：記録の文章・音・振動・演出
// CPU 戦（useGame）とオンライン対戦（useOnline）の両方で使う
//   me    … 自分の席（0 か 1）
//   names … 2人の名前
import { useState } from 'react';
import { describeAll } from './describe';
import { effectsFor } from './effects';
import { playSe, playBgm, stopBgm, haptic } from './sound';

const LOG_MAX = 30;   // 記録しておく文章の数
let bannerId = 1;
export const turnBanner = () => ({ id: `turn-${bannerId++}`, text: 'YOUR TURN', kind: 'turn' });

export function useEvents(me, names) {
  const [log, setLog] = useState([]);           // 起きたことの記録（新しい順）
  const [fx, setFx] = useState([]);             // 表示中の演出
  const [shake, setShake] = useState(null);     // 盤面の揺れ { key, strength }
  const [banner, setBanner] = useState(null);   // 中央の文字

  // 記録に足す（新しいものを先頭に）
  // setLog(old => ...) の形にすると、「その時点の最新の log」を受け取って新しい log を作れる
  function addLines(lines) {
    if (lines.length) setLog(old => [...lines.slice().reverse(), ...old].slice(0, LOG_MAX));
  }

  // 出来事に合わせて、音と振動を出す
  function playEventSounds(events, me) {
    for (const ev of events) {
      if (ev.type === 'move' || ev.type === 'launch' || (ev.type === 'command' && ev.card === 'soukougeki')) playSe('move');
      if ((ev.type === 'move' || ev.type === 'launch') && ev.captured) haptic.hit();
      if (ev.type === 'gekika') { playSe('gekika'); playBgm('bgmGekika'); }
      if (ev.type === 'gameOver') {
        stopBgm();
        if (ev.winner === me) haptic.win(); else haptic.lose();
      }
    }
  }

  // 出来事に合わせて演出を出す
  function showEffects(events, me) {
    const e = effectsFor(events, me);
    if (e.fx.length) setFx(old => [...old, ...e.fx]);
    if (e.shake) setShake(old => ({ key: (old ? old.key : 0) + 1, strength: e.shake }));
    if (e.banner) setBanner(e.banner);
  }

  // 出来事をまとめて見せる
  // who … 席と名前を、この呼び出しだけ指定したいとき（オンラインで、届いたばかりの値を使うため）
  function handleEvents(events, who = { me, names }) {
    addLines(describeAll(events, who.me, who.names));
    playEventSounds(events, who.me);
    showEffects(events, who.me);
  }

  // 新しい対局のために、記録と演出を空にする
  function reset() {
    setLog([]);
    setFx([]);
    setBanner(null);
  }

  return {
    log, fx, shake, banner, setBanner, addLines, handleEvents, reset,
    removeFx: id => setFx(old => old.filter(e => e.id !== id)),   // 演出が終わったら一覧から消す
    // 消え終わった文字が今の文字と同じときだけ消す（その間に新しい文字が出ていたら、そちらは残す）
    clearBanner: id => setBanner(b => (b && b.id === id ? null : b)),
  };
}
