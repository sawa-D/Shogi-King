// どの画面でも使う、共通のボタン（デザイン「墨と朱」）
// 受け取るもの（props）
//   label   … ボタンの文字
//   onPress … 押されたときに呼ぶ関数
//   small   … true なら小さいボタン
//   sub     … true なら目立たないボタン（墨の細い枠だけ）。false なら朱でぬりつぶした目立つボタン
//   disabled … true なら押せない（薄く表示する）
//   style   … 大きさなどを足したいとき（例：{ height: 64 }）
import { Pressable, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

export default function Button({ label, onPress, small, sub, disabled, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      // pressed … 指で押している間だけ true になる。押している間は少し薄くする
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        sub && styles.sub,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.text, small && styles.smallText, sub && styles.subText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,             // 指で押しやすい高さ
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  small: {
    minHeight: 40,
    paddingVertical: 6,
  },
  sub: {
    backgroundColor: 'transparent',
    borderColor: colors.ink,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.35,
  },
  text: {
    color: colors.onAccent,
    fontWeight: 'bold',
    fontSize: 15,
  },
  smallText: {
    fontSize: 13,
  },
  subText: {
    color: colors.ink,
  },
});
