// 出来事（events）から、出す演出を決める
// ここは「何を出すか」を決めるだけ。実際の動き（アニメーション）は Fx.js が担当する
// 演出は見た目の飾りで、ルールには一切関係しない
// （駒が動く様子は、Board.js が駒の場所の変化を見て自動で滑らせる）

let nextId = 1;   // 演出1つ1つに付ける番号（React の key に使う）

// 戻り値
//   fx     … 盤面の上に重ねる演出の一覧 [{ id, kind, ... }]
//   shake  … 盤面を揺らす強さ（0 なら揺らさない）
//   banner … 盤面の中央に出す文字（なければ null）
export function effectsFor(events, me) {
  const fx = [];
  let shake = 0;
  let banner = null;
  const add = (kind, props) => fx.push({ id: nextId++, kind, ...props });
  // その駒の持ち主が「自分から見て相手」か（駒の残像を逆さに描くため）
  const enemyOf = owner => owner !== me;

  for (const ev of events) {
    switch (ev.type) {
      case 'move':
        if (ev.captured) add('burst', { at: ev.to, color: '#ffcf6b', size: 1.3 });
        break;
      case 'launch':
        add('cannon', { from: ev.from, to: ev.to, captured: !!ev.captured });
        if (ev.captured) shake = Math.max(shake, 5);
        break;
      case 'reap':
        if (ev.at) add('slash', { at: ev.at, piece: ev.piece, enemy: enemyOf(1 - ev.p) });
        break;
      case 'command':
        if (ev.card === 'rakurai' && ev.at) { add('lightning', { at: ev.at, piece: ev.piece, enemy: enemyOf(1 - ev.p) }); shake = Math.max(shake, 5); }
        if (ev.card === 'geigeki' && ev.at) { add('reticle', { at: ev.at, piece: ev.piece, enemy: enemyOf(1 - ev.p) }); shake = Math.max(shake, 3); }
        if (ev.card === 'tettai' && ev.at) add('smoke', { at: ev.at, piece: ev.piece, enemy: enemyOf(ev.p) });
        if (ev.card === 'ryuka' && ev.at) add('dragon', { at: ev.at });
        if (ev.card === 'toppu' && ev.moves) for (const mv of ev.moves) add('wind', { from: mv.from, to: mv.to });
        if (ev.card === 'soukougeki' && ev.moves) {
          ev.moves.forEach((mv, i) => add('charge', { at: mv.from, delay: i * 40 }));
          shake = Math.max(shake, 4);
        }
        break;
      case 'turnStart':
        if (ev.p === me && !banner) banner = { text: 'YOUR TURN', kind: 'turn' };
        break;
      case 'gekika':
        // 相手のときは「相手が激化！」（CPU 戦でもオンラインでも同じ言葉にする）。激化はターン開始より優先
        banner = { text: ev.p === me ? '激化！' : '相手が激化！', kind: 'gekika' };
        break;
    }
  }
  if (banner) banner.id = nextId++;
  return { fx, shake, banner };
}
