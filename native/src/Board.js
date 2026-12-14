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
//
// 位置の考え方：エンジンの (r, c) はいつも同じ。画面に描く位置だけを、me に合わせて変える
//
// 盤面は3枚の層を重ねて作る
//   1. マスの層（色・「陣」の文字・タップを受け取る）
//   2. 駒の層（駒が動くとき、ほかのマスに隠れずに滑っていけるように、マスとは別にする）
//   3. 演出の層・文字の層
import { useEffect, useRef } from 'react';
import { Animated, View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { ROWS, COLS } from './game';
import Piece, { GAP } from './Piece';
import FxLayer from './Fx';
import Banner from './Banner';
import { colors } from './colors';

export default function Board({ state, sel, reapTargets, onCellPress, fx, onFxDone, shake, banner, onBannerDone, gekika, me = 0 }) {
  // エンジンの (r, c) ⇔ 画面の (行, 列)。ひっくり返すときは、上下も左右も逆にする（同じ計算で行き来できる）
  const flip = me === 1;
  const toView = (r, c) => (flip ? { r: ROWS - 1 - r, c: COLS - 1 - c } : { r, c });

  // 画面の幅に合わせて、1マスの大きさを決める（最大 64）
  const { width } = useWindowDimensions();
  const size = Math.min(Math.floor((width - 32) / COLS), 64);
  const boardW = COLS * size + (COLS + 1) * GAP;
  const boardH = ROWS * size + (ROWS + 1) * GAP;

  // ---- 揺れ ----
  const shakeX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!shake || !shake.strength) return;
    const s = shake.strength;
    const to = toValue => Animated.timing(shakeX, { toValue, duration: 60, useNativeDriver: true });
    Animated.sequence([to(s), to(-s), to(s / 2), to(-s / 2), to(0)]).start();
  }, [shake && shake.key]);   // key が変わったときだけ揺らす

  // ---- 激化中のふちの光（ゆっくり明るくなったり暗くなったりをくり返す） ----
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!gekika) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.3, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [gekika]);

  // マス (r,c) をどう目立たせるか
  function markOf(r, c) {
    if (reapTargets.some(t => t.r === r && t.c === c)) return 'reap';
    if (!sel) return null;
    if (sel.type === 'piece' && sel.r === r && sel.c === c) return 'selected';
    if (sel.picks && sel.picks.some(t => t.r === r && t.c === c)) return 'selected';  // 突風で1つ目に選んだ駒
    const t = sel.targets.find(t => t.r === r && t.c === c);
    if (!t) return null;
    if (t.launch) return 'launch';
    const piece = state.board[r][c];
    if (!piece) return 'move';
    return piece.owner === me ? 'pick' : 'capture';   // 自分の駒が対象（撤退・龍化）なら青
  }

  // 直前に動いた駒の「移動元」と「移動先」（まだ誰も動いていないときは null）
  const last = state.last;
  const isLastCell = (r, c) => !!last && ((last.fr === r && last.fc === c) || (last.tr === r && last.tc === c));

  // 盤面にある駒を、画面の場所つきの一覧にする
  const pieces = [];
  state.board.forEach((row, r) => row.forEach((piece, c) => { if (piece) pieces.push({ piece, ...toView(r, c) }); }));

  return (
    <Animated.View style={[styles.board, { width: boardW, height: boardH, transform: [{ translateX: shakeX }] }]}>
      {/* 1. マスの層（画面の上の行から順に並べる。それぞれのマスがエンジンのどのマスかは toView で求める） */}
      {[...Array(ROWS)].map((_, vr) => (
        <View key={vr} style={styles.row}>
          {[...Array(COLS)].map((_, vc) => {
            const { r, c } = toView(vr, vc);
            return (
              <Cell
                key={vc}
                row={vr}
                empty={!state.board[r][c]}
                size={size}
                mark={markOf(r, c)}
                isLast={isLastCell(r, c)}
                onPress={() => onCellPress(r, c)}
              />
            );
          })}
        </View>
      ))}

      {/* 2. 駒の層（タップは下のマスに通す） */}
      <View pointerEvents="none" style={styles.layer}>
        {pieces.map(({ piece, r, c }) => (
          // key を駒の id にする → 駒が動いても「同じ駒」として扱われ、前の場所から滑らせられる
          <PlacedPiece key={piece.id} piece={piece} r={r} c={c} size={size} enemy={piece.owner !== me} />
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

// 駒1つ。画面の場所 (r,c) が変わったら、前の場所から新しい場所へ滑らせる
function PlacedPiece({ piece, r, c, size, enemy }) {
  const x = GAP + c * (size + GAP);
  const y = GAP + r * (size + GAP);
  // ValueXY … x と y の2つを持つ Animated.Value
  const pos = useRef(new Animated.ValueXY({ x, y })).current;

  useEffect(() => {
    Animated.timing(pos, { toValue: { x, y }, duration: 220, useNativeDriver: true }).start();
  }, [x, y]);   // 場所が変わったときだけ動かす

  return (
    <Animated.View style={[styles.placed, { width: size, height: size, transform: pos.getTranslateTransform() }]}>
      <Piece type={piece.type} enemy={enemy} size={size} />
    </Animated.View>
  );
}

// 目立たせ方ごとの色
const markColors = {
  selected: 'rgba(233,185,73,0.85)',  // 選んでいる駒：金色
  move: 'rgba(90,200,120,0.55)',      // 行けるマス：緑
  capture: 'rgba(217,83,79,0.75)',    // 相手の駒を取れる・対象にできる：赤
  pick: 'rgba(80,150,230,0.75)',      // 自分の駒を対象にできる：青
  launch: 'rgba(240,150,50,0.8)',     // 砲兵の撃ち出し先：オレンジ
  reap: 'rgba(160,60,200,0.75)',      // 死神が破壊できる：紫
};

// 1マス分の部品（駒は描かない。駒は「駒の層」が描く）
// row … 画面の上から何行目か
function Cell({ row, empty, size, mark, isLast, onPress }) {
  // 画面の一番下の行＝自分の陣、一番上の行＝相手の陣
  const isMyJin = row === ROWS - 1;
  const isEnemyJin = row === 0;
  const bg = isMyJin ? colors.jinMine : isEnemyJin ? colors.jinEnemy : colors.board;

  return (
    <Pressable onPress={onPress} style={[styles.cell, { width: size, height: size, backgroundColor: bg }]}>
      {/* 目立たせる色を、マスの上に重ねる */}
      {mark && <View style={[styles.overlay, { backgroundColor: markColors[mark] }]} />}
      {isLast && !mark && <View style={styles.lastMark} />}
      {empty && (isMyJin || isEnemyJin) && <Text style={[styles.jinText, { fontSize: size * 0.38 }]}>陣</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: colors.line, // 枠線の色（マスのすきまから見える）
    padding: GAP,
    gap: GAP,
    borderRadius: 6,
  },
  row: {
    flexDirection: 'row', // 横に並べる（React Native のふつうは縦並び）
    gap: GAP,
  },
  cell: {
    alignItems: 'center',     // 横方向の中央
    justifyContent: 'center', // 縦方向の中央
  },
  overlay: {
    ...StyleSheet.absoluteFillObject, // マス全体に重ねる
  },
  lastMark: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  jinText: {
    color: 'rgba(255,255,255,0.13)',
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
  },
  placed: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gekikaGlow: {
    ...StyleSheet.absoluteFillObject,
    margin: -3,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#ff3b2f',
  },
  bannerWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
