// 盤面を表示する部品（コンポーネント）
// 受け取るもの（props）
//   state        … 対局の状態
//   sel          … 選んでいる駒やカード（行けるマスを色付けする）
//   reapTargets  … 死神が破壊できるマス
//   onCellPress  … マスがタップされたときに呼ぶ関数
//   fx, onFxDone … 演出の一覧と、演出が終わったときに呼ぶ関数
//   shake        … { key, strength }。key が変わったら盤面を揺らす
//   banner, onBannerDone … 中央に出す文字と、消えたときに呼ぶ関数
//   gekika       … true なら自分が激化中（盤面のふちを赤く光らせる）
//   me           … 自分の席（0 か 1）。1 のときは盤面を180度ひっくり返して、自分の陣が下に来るようにする
//   maxHeight    … 盤面に使ってよい高さ（なければ画面の大きさから決める）
//
// 位置の考え方：
//   - エンジンの (r, c) はいつも同じ。画面に描く位置だけを、me に合わせて変える（toView）
//   - マス・駒・演出は、どれも cellXY（Fx.js）の同じ計算で位置を決める。
//     置き方をそろえておくと、端末によって配置の計算が少し違っても、マスと駒がずれない
//
// 盤面は3枚の層を重ねて作る
//   1. マスの層（色・「陣」の文字・タップを受け取る）
//   2. 駒の層（駒が動くとき、ほかのマスに隠れずに滑っていけるように、マスとは別にする）
//   3. 演出の層・文字の層
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, View, Text, Pressable, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { ROWS, COLS, Engine } from './game';
import Piece, { GAP } from './Piece';
import FxLayer, { cellXY } from './Fx';
import Banner from './Banner';
import { colors, MINCHO } from './colors';

export default function Board({ state, sel, reapTargets, onCellPress, fx, onFxDone, shake, banner, onBannerDone, gekika, me = 0, maxHeight }) {
  // エンジンの (r, c) ⇔ 画面の (行, 列)。ひっくり返すときは、上下も左右も逆にする（同じ計算で行き来できる）
  const flip = me === 1;
  const toView = (r, c) => (flip ? { r: ROWS - 1 - r, c: COLS - 1 - c } : { r, c });

  // 画面の大きさに合わせて、1マスの大きさを決める
  //   幅：画面の幅から左右の余白（8px ずつ）を引いた分いっぱいまで（Web の広い画面では 520px まで）
  //   高さ：maxHeight（盤面に使ってよい高さ）があれば、それに収める
  const { width, height } = useWindowDimensions();
  const usableW = Math.min(width, Platform.OS === 'web' ? 520 : width) - 16;
  let size = Math.floor(Math.min((usableW - (COLS + 1) * GAP) / COLS, (height * 0.6) / ROWS));
  if (maxHeight) size = Math.max(30, Math.min(size, Math.floor((maxHeight - (ROWS + 1) * GAP) / ROWS)));   // 残りの高さに収める（最小 30）
  const boardW = COLS * size + (COLS + 1) * GAP;
  const boardH = ROWS * size + (ROWS + 1) * GAP;

  // ---- 揺れ ----
  const shakeX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!shake || !shake.strength) return;
    const s = shake.strength;
    const to = toValue => Animated.timing(shakeX, { toValue, duration: 60, useNativeDriver: false });
    Animated.sequence([to(s), to(-s), to(s / 2), to(-s / 2), to(0)]).start();
  }, [shake && shake.key]);   // key が変わったときだけ揺らす

  // ---- 激化中のふちの光（ゆっくり明るくなったり暗くなったりをくり返す） ----
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!gekika) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0.3, duration: 900, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [gekika]);

  // マス (r,c) の目印（Web 版と同じ見た目）
  //   dot     … 真ん中の点（行けるマス：朱、砲兵の撃ち出し先：黄土）
  //   ring    … マスのふちの枠（取れる駒：朱、選んだ駒：墨 など）
  //   last    … 直前に動いたマス（右上の小さな朱の菱形）
  //   guarded … 防人に守られている駒（藍の点線の枠）
  const reaper = state.phase === 'reap' ? Engine.currentReaper(state) : null;   // 破壊する駒を選んでいる死神
  const targets = reapTargets.length ? reapTargets : sel ? sel.targets : [];
  const same = (p, r, c) => p && p.r === r && p.c === c;

  function marksOf(r, c) {
    const piece = state.board[r][c];
    const m = { dot: null, ring: null, ringWidth: 3, last: isLastCell(r, c), guarded: !!piece && Engine.guarded(state.board, r, c) };
    const ring = (color, width = 3) => { m.ring = color; m.ringWidth = width; };
    // 弱いものから順に決めて、強いもので上書きする（Web 版の css と同じ優先順位）
    if ((sel && sel.type === 'piece' && same(sel, r, c)) || (sel && sel.picks && sel.picks.some(p => same(p, r, c))) || same(reaper, r, c)) ring(MARK.selected);
    const t = targets.find(t => same(t, r, c));
    if (t && t.launch) { ring(MARK.launch, 4); if (!piece) m.dot = MARK.launch; }
    else if (t && piece) ring(MARK.capture, 4);
    else if (t) m.dot = MARK.move;
    if (sel && sel.type === 'piece' && sel.targets.some(t => t.launch && t.fr === r && t.fc === c)) ring(MARK.launchSrc);   // 撃ち出す歩兵
    return m;
  }

  // 直前に動いた駒の「移動元」と「移動先」（まだ誰も動いていないときは null）
  const last = state.last;
  const isLastCell = (r, c) => !!last && ((last.fr === r && last.fc === c) || (last.tr === r && last.tc === c));

  // マスの一覧と、駒の一覧（どちらも画面の位置つき）
  const cells = [];
  const pieces = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const v = toView(r, c);
      cells.push({ r, c, v });
      const piece = state.board[r][c];
      if (piece) pieces.push({ piece, v });
    }
  }

  return (
    <Animated.View style={[styles.board, { width: boardW, height: boardH, transform: [{ translateX: shakeX }] }]}>
      {/* 1. マスの層 */}
      {cells.map(({ r, c, v }) => (
        <Cell
          key={`${r}-${c}`}
          pos={cellXY(v, size)}
          row={v.r}
          empty={!state.board[r][c]}
          size={size}
          marks={marksOf(r, c)}
          onPress={() => onCellPress(r, c)}
        />
      ))}

      {/* 2. 駒の層（タップは下のマスに通す） */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {pieces.map(({ piece, v }) => (
          // key を駒の id にする → 駒が動いても「同じ駒」として扱われ、前の場所から滑らせられる
          <PlacedPiece key={piece.id} piece={piece} pos={cellXY(v, size)} size={size} enemy={piece.owner !== me}
            locked={Engine.isBound(state, piece.id)} />
        ))}
      </View>

      {/* 激化中のふちの光 */}
      {gekika && <Animated.View pointerEvents="none" style={[styles.gekikaGlow, { opacity: glow }]} />}

      {/* 3. 演出の層・文字の層 */}
      <FxLayer fx={fx} size={size} boardSize={boardW} onDone={onFxDone} toView={toView} />
      {banner && (
        <View pointerEvents="none" style={styles.bannerWrap}>
          <Banner key={banner.id} banner={banner} onDone={() => onBannerDone(banner.id)} />
        </View>
      )}
    </Animated.View>
  );
}

// 駒1つ。置く場所は left・top で決め、動いたときだけ「前の場所との差」を 0 に向けて縮めて、滑って見せる
// （止まっているときの位置はアニメーションに頼らないので、何があっても正しいマスに表示される）
function PlacedPiece({ piece, pos, size, enemy, locked }) {
  const prev = useRef(pos);   // 前に描いた場所
  const offset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  // useLayoutEffect … 画面に描かれる「直前」に動く。新しい場所に一瞬だけ表示されてから戻る、というちらつきを防ぐ
  useLayoutEffect(() => {
    const dx = prev.current.x - pos.x;
    const dy = prev.current.y - pos.y;
    prev.current = pos;
    if (!dx && !dy) return;
    offset.setValue({ x: dx, y: dy });   // まず前の場所に見えるようにずらしてから
    Animated.timing(offset, { toValue: { x: 0, y: 0 }, duration: 220, useNativeDriver: false }).start();   // 新しい場所へ
  }, [pos.x, pos.y]);

  return (
    <Animated.View style={[styles.placed, { left: pos.x, top: pos.y, width: size, height: size, transform: offset.getTranslateTransform() }]}>
      <Piece type={piece.type} enemy={enemy} size={size} locked={locked} />
    </Animated.View>
  );
}

// 目印の色（デザイン「墨と朱」）
const MARK = {
  move: 'rgba(200,54,29,0.8)',       // 行けるマス・出せるマス：朱の点
  capture: colors.red,               // 取れる駒・指令の対象：朱の枠
  launch: colors.ochre,              // 砲兵の撃ち出し先：黄土色
  launchSrc: 'rgba(201,138,30,0.55)',// 撃ち出す歩兵：薄い黄土色の枠
  selected: colors.ink,              // 選んだ駒：墨の枠
  last: colors.red,                  // 直前に動いたマス：朱の小さな菱形
  guard: colors.ai,                  // 防人に守られている駒：藍の点線
};

// 1マス分の部品（駒は描かない。駒は「駒の層」が描く）
//   pos … 盤面の中での位置 { x, y }   row … 画面の上から何行目か   marks … 目印（marksOf）
function Cell({ pos, row, empty, size, marks, onPress }) {
  // 画面の一番下の行＝自分の陣、一番上の行＝相手の陣
  const isMyJin = row === ROWS - 1;
  const isEnemyJin = row === 0;
  const bg = isMyJin ? colors.jinMine : isEnemyJin ? colors.jinEnemy : colors.board;
  const dot = size * 0.3;

  return (
    <Pressable onPress={onPress} style={[styles.cell, { left: pos.x, top: pos.y, width: size, height: size, backgroundColor: bg }]}>
      {empty && (isMyJin || isEnemyJin) && <Text style={[styles.jinText, { fontSize: size * 0.38 }]}>陣</Text>}
      {/* マスのふちの枠（駒は別の層で上に描かれるので、枠は駒のまわりに見える） */}
      {marks.ring && <View style={[styles.fill, { borderWidth: marks.ringWidth, borderColor: marks.ring }]} />}
      {/* 真ん中の点 */}
      {marks.dot && <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: marks.dot }} />}
      {/* 直前に動いたマスの印（右上の小さな菱形＝45度回した正方形） */}
      {marks.last && <View style={styles.last} />}
      {/* 防人に守られている駒の、藍の点線の枠 */}
      {marks.guarded && <View style={styles.guard} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: colors.line, // 枠線の色（マスのすきまから見える）
  },
  cell: {
    position: 'absolute',
    alignItems: 'center',     // 横方向の中央
    justifyContent: 'center', // 縦方向の中央
  },
  fill: {
    ...StyleSheet.absoluteFill, // マス全体に重ねる
  },
  guard: {
    position: 'absolute',
    left: 3, top: 3, right: 3, bottom: 3,
    borderWidth: 2,
    borderStyle: 'dashed',   // 点線
    borderColor: MARK.guard,
  },
  last: {
    position: 'absolute', top: 4, right: 4, width: 7, height: 7,
    backgroundColor: MARK.last, transform: [{ rotate: '45deg' }],
  },
  jinText: {
    color: 'rgba(27,23,18,0.07)',
    fontFamily: MINCHO,
  },
  placed: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gekikaGlow: {
    ...StyleSheet.absoluteFill,
    margin: -3,
    borderWidth: 3,
    borderColor: colors.red,
  },
  bannerWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
