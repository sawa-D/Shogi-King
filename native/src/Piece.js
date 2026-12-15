// 駒の見た目（盤面と、演出の「残像」の両方で使う）
// 将棋の駒らしい五角形（上がとがった形）を、react-native-svg で描く
// 受け取るもの（props）
//   type    … 駒の種類（'fu' など）
//   enemy   … true なら相手の駒（180度回して、少し色を変える）
//   size    … マスの大きさ
//   locked  … true なら、このターン動けない駒（縛兵・伏兵・突風のあと）。薄く表示する
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polygon, LinearGradient, Stop, Defs } from 'react-native-svg';
import { CARDS } from './game';
import { colors, MINCHO } from './colors';

export const GAP = 2;   // マスとマスのすきま（盤面の枠の太さも同じ）

// 駒の形（幅と高さを 100 としたときの5つの角の位置。Web 版の css と同じ形）
//   上のとがった先 → 右の肩 → 右下 → 左下 → 左の肩
const SHAPE = '50,1 88,18 99,99 1,99 12,18';

export function pieceLabel(type, enemy) {
  if (type === 'king') return enemy ? '玉' : '王';
  return CARDS[type].short;
}

export default function Piece({ type, enemy, size, locked }) {
  const w = size * 0.84;
  const h = size * 0.88;
  // 紙の色：上を少し明るく、下を少し暗くして、立体っぽく見せる。相手の駒は少し暗い紙
  const light = enemy ? '#f3ead6' : '#fffaf0';
  const dark = enemy ? colors.pieceEnemy : colors.piece;
  const gradId = enemy ? 'woodEnemy' : 'woodMine';   // グラデーションの名前（駒ごとに同じ名前でよい）

  return (
    <View
      style={[
        styles.piece,
        {
          width: w,
          height: h,
          paddingTop: h * 0.14,   // とがった部分のぶん、文字を少し下げる
          opacity: locked ? 0.55 : 1,
          transform: [{ rotate: enemy ? '180deg' : '0deg' }],
        },
      ]}
    >
      {/* 駒の形。viewBox="0 0 100 100" … 中の座標を 0〜100 で書けるようにする */}
      <Svg width={w} height={h} viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
        </Defs>
        <Polygon points={SHAPE} fill={`url(#${gradId})`} stroke={colors.ink} strokeWidth={2.5} strokeLinejoin="round" />
      </Svg>
      <Text
        style={[styles.text, { fontSize: size * (type === 'king' ? 0.44 : 0.4) }, type === 'ryu' && styles.promoted]}
        allowFontScaling={false}   // iPhone の「文字を大きく」の設定で、駒から文字がはみ出さないようにする
      >
        {pieceLabel(type, enemy)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: colors.pieceText,
    fontFamily: MINCHO,   // 駒の文字は明朝体
  },
  promoted: {
    color: colors.red,
  },
});
