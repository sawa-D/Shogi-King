// どの画面でも使う、共通のボタン
// 受け取るもの（props）
//   label   … ボタンの文字
//   onPress … 押されたときに呼ぶ関数
//   small   … true なら小さいボタン（右上の「ルール」など）
//   sub     … true なら目立たない色のボタン
//   disabled … true なら押せない（薄く表示する）
//   style   … 大きさなどを足したいとき（例：{ height: 64 }）
import { Pressable, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

export default function Button({ label, onPress, small, sub, disabled, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // pressed … 指で押している間だけ true になる。押している間は少し暗くする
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
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  small: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  sub: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.muted,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.35,
  },
  text: {
    color: colors.pieceText,
    fontWeight: 'bold',
    fontSize: 16,
  },
  smallText: {
    fontSize: 13,
  },
  subText: {
    color: colors.text,
  },
});
