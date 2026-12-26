// 線で描く小さなアイコン（react-native-svg）と、アイコンだけのボタン
// path の「d」は SVG の線の描き方（M=そこへ移動、L=線を引く、a=円弧…）。デザイン案と同じ形
import { Pressable, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from './colors';

const PATHS = {
  bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8', 'M10 20a2 2 0 0 0 4 0'],
  book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z', 'M4 21V5'],
  soundOn: ['M11 5 6 9H3v6h3l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7'],
  soundOff: ['M11 5 6 9H3v6h3l5 4z', 'M16 9l5 6', 'M21 9l-5 6'],
  back: ['M15 6l-6 6 6 6'],
  next: ['M9 6l6 6-6 6'],
  pen: ['M4 20h4L19 9l-4-4L4 16z'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
  up: ['M12 19V5', 'M6 11l6-6 6 6'],
  down: ['M12 5v14', 'M6 13l6 6 6-6'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
};

export function Icon({ name, size = 20, color = colors.ink, width = 1.6 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name].map((d, i) => <Path key={i} d={d} />)}
    </Svg>
  );
}

// 44×44 の押せる範囲を持つ、アイコンだけのボタン。label は読み上げ用（画面には出ない）
//   dot … true なら右上に朱の点（お知らせの未読など）
export function IconButton({ name, label, onPress, dot }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.5 }]}>
      <Icon name={name} />
      {dot && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 10, right: 11, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
});
