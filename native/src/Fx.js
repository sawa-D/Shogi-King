// 演出（落雷・突風・死神など）を盤面の上に重ねて表示する
// effects.js が決めた演出の一覧を受け取り、1つずつアニメーションさせる。終わったら onDone で消してもらう
//
// アニメーションの基本の形：
//   1. useAnim で「0 から 1 へ変わっていく数」を作る
//   2. その数を interpolate（＝0〜1 を、好きな値の範囲に変換）して、位置・大きさ・透明度に使う
import { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import Piece, { GAP } from './Piece';

// ---------- 共通の道具 ----------

// マス (r,c) の左上の位置（盤面の枠の太さ＝GAP も含める）。盤面（Board.js）もこの計算でマスと駒を置く
export const cellXY = (at, size) => ({ x: GAP + at.c * (size + GAP), y: GAP + at.r * (size + GAP) });
// マスの中心
const cellCenter = (at, size) => { const p = cellXY(at, size); return { x: p.x + size / 2, y: p.y + size / 2 }; };

// 0 → 1 へ、duration ミリ秒かけて変わる数を作る（delay ミリ秒待ってから始める）
// use で始まる名前なので、これも「自分で作ったフック」
function useAnim(duration, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration, useNativeDriver: false }),
    ]).start();
  }, []);
  return v;
}

// interpolate を短く書くための道具：lerp(v, [0, 0.5, 1], [0, 1, 0]) のように使う
const lerp = (v, inputRange, outputRange) => v.interpolate({ inputRange, outputRange });

// 中心 (cx, cy)・大きさ s の、丸い形
function circleStyle(cx, cy, s) {
  return { position: 'absolute', left: cx - s / 2, top: cy - s / 2, width: s, height: s, borderRadius: s / 2 };
}

// ---------- 部品 ----------

// 衝撃の輪と、飛び散る8つの粒
function Burst({ at, size, color, scale = 1.6, delay = 0 }) {
  const v = useAnim(600, delay);
  const c = cellCenter(at, size);
  const s = scale * size;
  // 粒の飛ぶ方向は、最初に1回だけ決める（描き直すたびに変わらないように useRef に入れる）
  const dirs = useRef([...Array(8)].map((_, i) => {
    const a = (i * Math.PI) / 4 + Math.random() * 0.4;
    const d = size * (0.55 + Math.random() * 0.3);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  })).current;
  const r = size * 0.18;

  return (
    <>
      <Animated.View style={[circleStyle(c.x, c.y, s), { borderWidth: 3, borderColor: color,
        opacity: lerp(v, [0, 1], [0.95, 0]), transform: [{ scale: lerp(v, [0, 1], [0.2, 1]) }] }]} />
      {dirs.map((d, i) => (
        <Animated.View key={i} style={[circleStyle(c.x, c.y, r), { backgroundColor: color,
          opacity: lerp(v, [0, 1], [1, 0]),
          transform: [{ translateX: lerp(v, [0, 1], [0, d.x]) }, { translateY: lerp(v, [0, 1], [0, d.y]) }, { scale: lerp(v, [0, 1], [1, 0.3]) }] }]} />
      ))}
    </>
  );
}

// 壊された駒の残像（少しふくらんでから、回りながら小さく消える）
// rise が true なら、上にふわっと消える（撤退）
function Ghost({ at, size, piece, enemy, rise, delay = 0 }) {
  const v = useAnim(650, delay);
  const p = cellXY(at, size);
  const transform = rise
    ? [{ translateY: lerp(v, [0, 1], [0, -size * 0.4]) }, { scale: lerp(v, [0, 1], [1, 0.7]) }]
    : [{ scale: lerp(v, [0, 0.25, 1], [1, 1.08, 0.4]) }, { rotate: lerp(v, [0, 0.25, 1], ['0deg', '-4deg', '12deg']) }];
  return (
    <Animated.View style={[styles.cell, { left: p.x, top: p.y, width: size, height: size,
      opacity: lerp(v, [0, 0.25, 1], [1, 1, 0]), transform }]}>
      <Piece type={piece} enemy={enemy} size={size} />
    </Animated.View>
  );
}

// ---------- 効果ごとの演出 ----------

// 落雷：空から稲妻が落ち、画面が一瞬光って、駒が砕ける
function Lightning({ at, size, piece, enemy, boardSize }) {
  const v = useAnim(600);
  const p = cellXY(at, size);
  const top = -size * 0.6;            // 盤面より少し上から
  const h = p.y + size / 2 - top;     // 駒の中心まで
  // 稲妻の折れ線（マスの幅と高さに対する割合）
  const pts = [[0.5, 0], [0.3, 0.3], [0.62, 0.38], [0.34, 0.7], [0.6, 0.75], [0.5, 1]]
    .map(([x, y]) => ({ x: p.x + x * size, y: top + y * h }));
  // 折れ線の1本1本を、細長い四角を回転させて描く
  const segs = pts.slice(1).map((b, i) => {
    const a = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, len, angle };
  });
  const flash = lerp(v, [0, 0.1, 0.3, 0.45, 1], [0, 1, 0.3, 1, 0]);

  return (
    <>
      {/* 盤面全体が一瞬明るくなる */}
      <Animated.View style={[styles.full, { width: boardSize, height: boardSize, backgroundColor: '#fff8c8',
        opacity: lerp(v, [0, 0.15, 0.75, 1], [0, 0.35, 0, 0]) }]} />
      {segs.map((s, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: s.cx - s.len / 2, top: s.cy - 3, width: s.len + 2, height: 6,
          backgroundColor: '#fffbe0', borderRadius: 3, opacity: flash,
          shadowColor: '#ffe65a', shadowOpacity: 1, shadowRadius: 6,   // まわりの光（iPhone のみ）
          transform: [{ rotate: `${s.angle}rad` }] }} />
      ))}
      <Ghost at={at} size={size} piece={piece} enemy={enemy} delay={180} />
      <Burst at={at} size={size} color="#ffe35a" scale={1.8} delay={180} />
    </>
  );
}

// 迎撃：照準が絞られて撃ち抜く
function Reticle({ at, size, piece, enemy }) {
  const v = useAnim(650);
  const c = cellCenter(at, size);
  const s = size * 1.1;
  const line = { position: 'absolute', backgroundColor: '#5fd08f' };
  return (
    <>
      <Animated.View style={[circleStyle(c.x, c.y, s), {
        opacity: lerp(v, [0, 0.5, 0.7, 1], [0, 1, 1, 0]),
        transform: [{ scale: lerp(v, [0, 0.5, 1], [2, 1, 0.8]) }, { rotate: lerp(v, [0, 0.5, 1], ['-90deg', '0deg', '0deg']) }] }]}>
        <View style={{ ...StyleSheet.absoluteFillObject, margin: s * 0.12, borderRadius: s, borderWidth: 3, borderColor: '#5fd08f' }} />
        <View style={[line, { left: s / 2 - 1.5, top: 0, width: 3, height: s * 0.24 }]} />
        <View style={[line, { left: s / 2 - 1.5, bottom: 0, width: 3, height: s * 0.24 }]} />
        <View style={[line, { top: s / 2 - 1.5, left: 0, height: 3, width: s * 0.24 }]} />
        <View style={[line, { top: s / 2 - 1.5, right: 0, height: 3, width: s * 0.24 }]} />
      </Animated.View>
      <Ghost at={at} size={size} piece={piece} enemy={enemy} delay={330} />
      <Burst at={at} size={size} color="#5fd08f" scale={1.5} delay={330} />
    </>
  );
}

// 死神：大鎌が斜めに切り裂く
function Slash({ at, size, piece, enemy }) {
  const v = useAnim(550);
  const c = cellCenter(at, size);
  const w = size * 1.5;
  return (
    <>
      <Animated.View style={[circleStyle(c.x, c.y, size * 1.1), { backgroundColor: 'rgba(40,0,60,0.6)',
        opacity: lerp(v, [0, 0.4, 1], [0, 1, 0]) }]} />
      <Animated.View style={{ position: 'absolute', left: c.x - w / 2, top: c.y - 3, width: w, height: 6, borderRadius: 3,
        backgroundColor: '#d8b6ff', shadowColor: '#8a3cff', shadowOpacity: 1, shadowRadius: 8,
        opacity: lerp(v, [0, 0.4, 1], [0, 1, 0]),
        transform: [{ rotate: '-35deg' }, { scaleX: lerp(v, [0, 0.4, 1], [0, 1, 1.1]) }] }} />
      <Ghost at={at} size={size} piece={piece} enemy={enemy} delay={200} />
      <Burst at={at} size={size} color="#b07cff" scale={1.4} delay={200} />
    </>
  );
}

// 撤退：煙に包まれて手札へ戻る
function Smoke({ at, size, piece, enemy }) {
  const p = cellXY(at, size);
  const puffs = useRef([...Array(5)].map(() => ({
    r: size * (0.25 + Math.random() * 0.15),
    x: p.x + size * (0.2 + Math.random() * 0.6),
    y: p.y + size * (0.5 + Math.random() * 0.3),
  }))).current;
  return (
    <>
      <Ghost at={at} size={size} piece={piece} enemy={enemy} rise />
      {puffs.map((pf, i) => <Puff key={i} {...pf} size={size} delay={i * 50} />)}
    </>
  );
}
function Puff({ x, y, r, size, delay }) {
  const v = useAnim(750, delay);
  return (
    <Animated.View style={[circleStyle(x, y, r * 2), { backgroundColor: 'rgba(210,200,190,0.55)',
      opacity: lerp(v, [0, 1], [0.9, 0]),
      transform: [{ translateY: lerp(v, [0, 1], [0, -size * 0.7]) }, { scale: lerp(v, [0, 1], [0.6, 1.4]) }] }]} />
  );
}

// 龍化：赤い光があふれる
function Dragon({ at, size }) {
  const v = useAnim(800);
  const c = cellCenter(at, size);
  return (
    <>
      <Animated.View style={[circleStyle(c.x, c.y, size * 1.8), { backgroundColor: 'rgba(255,90,60,0.55)',
        opacity: lerp(v, [0, 0.4, 1], [0, 1, 0]), transform: [{ scale: lerp(v, [0, 0.4, 1], [0.3, 1, 1.2]) }] }]} />
      <Burst at={at} size={size} color="#ff5a3c" scale={1.6} />
    </>
  );
}

// 突風：横に吹き抜ける風の筋
function Wind({ from, to, size }) {
  const a = cellXY(to, size);
  const b = cellXY(from, size);
  const dir = Math.sign(a.x - b.x) || -1;   // 風の向き（左なら -1）
  const left = Math.min(a.x, b.x) - size * 0.5;
  const width = size * 3;
  const streaks = useRef([0, 1, 2, 3].map(i => ({ y: b.y + size * (0.2 + i * 0.2), len: size * (0.6 + Math.random() * 0.5) }))).current;
  return streaks.map((s, i) => <Streak key={i} {...s} dir={dir} left={left} width={width} delay={i * 60} />);
}
function Streak({ y, len, dir, left, width, delay }) {
  const v = useAnim(650, delay);
  const start = dir < 0 ? left + width - len : left;
  return (
    <Animated.View style={{ position: 'absolute', left: start, top: y, width: len, height: 3, borderRadius: 3,
      backgroundColor: 'rgba(220,245,255,0.95)',
      opacity: lerp(v, [0, 0.3, 1], [0, 1, 0]),
      transform: [{ translateX: lerp(v, [0, 1], [0, dir * (width - len)]) }] }} />
  );
}

// 総攻撃：駒がいた場所からオレンジの光
function Charge({ at, size, delay }) {
  const v = useAnim(500, delay);
  const c = cellCenter(at, size);
  return (
    <Animated.View style={[circleStyle(c.x, c.y, size * 0.6), { backgroundColor: 'rgba(255,170,80,0.45)',
      opacity: lerp(v, [0, 1], [0.9, 0]), transform: [{ scale: lerp(v, [0, 1], [0.5, 1.5]) }] }]} />
  );
}

// 砲兵：歩兵が弧を描いて飛んでいく
function Cannon({ from, to, captured, size }) {
  const v = useAnim(450);
  const a = cellCenter(from, size);
  const b = cellCenter(to, size);
  const s = size * 0.35;
  const dx = b.x - a.x, dy = b.y - a.y;
  return (
    <>
      <Animated.View style={[circleStyle(a.x, a.y, s), { backgroundColor: '#ffb347',
        shadowColor: '#ff8c1a', shadowOpacity: 1, shadowRadius: 6,
        opacity: lerp(v, [0, 0.95, 1], [1, 1, 0]),
        transform: [
          { translateX: lerp(v, [0, 1], [0, dx]) },
          { translateY: lerp(v, [0, 0.5, 1], [0, dy / 2 - size * 0.8, dy]) },   // 真ん中で一番高く（弧を描く）
          { scale: lerp(v, [0, 0.5, 1], [1, 1.3, 1]) },
        ] }]} />
      <Burst at={to} size={size} color={captured ? '#ff8c1a' : '#ffd28a'} scale={captured ? 1.9 : 1} delay={430} />
    </>
  );
}

// 演出の種類 → 部品と、全体の長さ（ミリ秒）
const KINDS = {
  burst: [Burst, 700],
  lightning: [Lightning, 900],
  reticle: [Reticle, 1000],
  slash: [Slash, 900],
  smoke: [Smoke, 1000],
  dragon: [Dragon, 900],
  wind: [Wind, 900],
  charge: [Charge, 800],
  cannon: [Cannon, 1100],
};

// 演出の中のマスの位置（at, from, to）を、エンジンの位置から画面の位置に直す
function toViewEffect(e, toView) {
  const out = { ...e };
  for (const k of ['at', 'from', 'to']) if (e[k]) out[k] = toView(e[k].r, e[k].c);
  return out;
}

// 1つの演出。長さの分だけ待ったら、onDone で「終わった」と知らせる
function Effect({ e, size, boardSize, onDone }) {
  const [Comp, duration] = KINDS[e.kind];
  useEffect(() => {
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, []);
  return <Comp {...e} size={size} boardSize={boardSize} />;
}

// 演出をすべて重ねる層（盤面と同じ大きさ。タップは下の盤面に通す）
//   toView … エンジンの位置 → 画面の位置（盤面をひっくり返しているときのため）
export default function FxLayer({ fx, size, boardSize, onDone, toView = (r, c) => ({ r, c }) }) {
  return (
    <View pointerEvents="none" style={[styles.full, { width: boardSize, height: boardSize }]}>
      {fx.map(e => (
        <Effect key={e.id} e={toViewEffect(e, toView)} size={size} boardSize={boardSize} onDone={() => onDone(e.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  full: { position: 'absolute', left: 0, top: 0 },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
