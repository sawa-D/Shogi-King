// ルールエンジンとの「つなぎ役」
// engine.js / cpu.js は Web 版・サーバーと同じファイルをそのまま使う（ルールを1か所で管理するため）
import Engine from '../../js/engine.js';
import Cpu from '../../js/cpu.js';

export { Engine, Cpu };
export const { CONFIG, CARDS, ROWS, COLS } = Engine;

// 新しい対局を作る
//   first  … 先手のプレイヤー（0＝自分、1＝CPU）
//   myDeck … 自分のデッキ（{ fu:5, ... }）。CPU はいつも標準デッキ
export function newGame(first = 0, myDeck = CONFIG.DECK) {
  const { state } = Engine.createGame({
    decks: [myDeck, CONFIG.DECK],
    first,
    seed: Math.floor(Math.random() * 2 ** 32),
    now: Date.now(),
  });
  return state;
}

// 盤面のマスに表示する文字（相手の王だけ「玉」）
export function pieceLabel(piece) {
  if (piece.type === 'king') return piece.owner === 1 ? '玉' : '王';
  return CARDS[piece.type].short;
}
