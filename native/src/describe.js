// エンジンが返す「出来事（events）」を、日本語の文章にする
// Web 版の js/match.js の describe() とほぼ同じ。画面の部品ではないので、ふつうの関数として書く
import { CARDS, CONFIG } from './game';

const N = key => (CARDS[key] ? CARDS[key].name : key);   // カードの種類 → 名前
const pname = p => (p === 0 ? 'あなた' : 'CPU');

export function describe(ev) {
  const who = ev.p !== undefined ? pname(ev.p) : '';
  switch (ev.type) {
    case 'turnStart': return `${who}のターン（マナ${ev.mana}）`;
    case 'deckEmpty': return `${who}の山札が切れているため引けません`;
    case 'pass':      return `${who}：動かせる駒がないためパス`;
    case 'gekika':    return `${who}が激化した！（マナ上限${CONFIG.MANA_MAX_GEKIKA}）`;
    case 'reap':      return `${who}：死神が${N(ev.piece)}を破壊した`;
    case 'summon':    return ev.ambush ? `${who}：${N(ev.card)}を伏兵として送り込んだ！` : `${who}：${N(ev.card)}を援軍に出した`;
    case 'move':
      if (!ev.captured) return `${who}：${N(ev.piece)}が移動した`;
      if (ev.captured === 'king') return `${who}が王を討ち取った！`;
      return `${who}：${N(ev.piece)}が${N(ev.captured)}を倒した（手札へ）`;
    case 'launch':
      if (!ev.captured) return `${who}：砲兵が歩兵を撃ち出した`;
      if (ev.captured === 'king') return `${who}：砲撃で王を討ち取った！`;
      return `${who}：砲撃！歩兵が${N(ev.captured)}を倒して散った（手札へ）`;
    case 'bound': return `${N(ev.piece)}は縛られた！次のターン動けない`;
    case 'command':
      switch (ev.card) {
        case 'shingun':    return `${who}：【進軍】駒をもう1回動かせる`;
        case 'fukuhei':    return `${who}：【伏兵】次の援軍を陣の外に出せる`;
        case 'hokyu':      return `${who}：【補給】カードを${ev.drawn}枚引いた`;
        case 'tettai':     return `${who}：【撤退】${N(ev.piece)}を手札に戻した`;
        case 'rakurai':    return `${who}：【落雷】${N(ev.piece)}を破壊した`;
        case 'ryuka':      return `${who}：【龍化】飛車が龍になった！`;
        case 'toppu':      return `${who}：【突風】${ev.pieces.map(N).join('と')}を左へ動かした`;
        case 'soukougeki': return `${who}：【総攻撃】${ev.moves.length}体が前進！`;
        case 'haisui':     return `${who}：【背水】このターンのマナ+2`;
        case 'geigeki':    return `${who}：【迎撃】${N(ev.piece)}を破壊した`;
      }
      return `${who}：【${N(ev.card)}】`;
    case 'gameOver':
      if (ev.reason === 'resign') return `${pname(1 - ev.winner)}が降参した`;
      return null;
  }
  return null;   // 文章にしない出来事
}

// 出来事の一覧 → 文章の一覧（文章にしないものは除く）
export const describeAll = events => events.map(describe).filter(Boolean);
