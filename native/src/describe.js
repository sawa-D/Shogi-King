// エンジンが返す「出来事（events）」を、日本語の文章にする
// Web 版の js/match.js の describe() とほぼ同じ。画面の部品ではないので、ふつうの関数として書く
//   me    … 自分の席（0 か 1）
//   names … 2人の名前（[0番の名前, 1番の名前]）。自分は「あなた」と表示する
import { CARDS, CONFIG } from './game';

const N = key => (CARDS[key] ? CARDS[key].name : key);   // カードの種類 → 名前

export function describe(ev, me, names) {
  const pname = p => (p === me ? 'あなた' : names[p] || '相手');
  const who = ev.p !== undefined ? pname(ev.p) : '';
  switch (ev.type) {
    case 'start':     return '対局開始！';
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
    case 'gameOver': {
      const loser = pname(1 - ev.winner);
      if (ev.reason === 'resign') return `${loser}が降参した`;
      if (ev.reason === 'timeout') return `${loser}の持ち時間が切れた`;
      if (ev.reason === 'disconnect') return `${loser}の接続が切れたままだった`;
      return null;
    }
  }
  return null;   // 文章にしない出来事
}

// 出来事の一覧 → 文章の一覧（文章にしないものは除く）
export const describeAll = (events, me, names) => events.map(ev => describe(ev, me, names)).filter(Boolean);

// 勝敗の理由（結果の表示に使う）
export function resultReason(reason, youWin) {
  const t = {
    king:       youWin ? '相手の王を討ち取りました' : '王を取られました',
    resign:     youWin ? '相手が降参しました' : '降参しました',
    timeout:    youWin ? '相手の持ち時間が切れました' : '持ち時間が切れました',
    disconnect: youWin ? '相手の接続が切れたままでした' : '接続が切れたままでした',
  };
  return t[reason] || '';
}
