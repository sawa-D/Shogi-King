// 画面のいちばん上の見出し（左に戻るボタン、その右に題名、下に墨の線）
// 受け取るもの（props）
//   title  … 題名
//   onBack … 戻るボタンを押したとき（なければ router.back() で1つ前の画面へ）
//   right  … 右端に置きたいもの（なくてよい）
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { IconButton } from './Icon';
import { colors, MINCHO } from './colors';

export default function Header({ title, onBack, right }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.back}><IconButton name="back" label="戻る" onPress={onBack || (() => router.back())} /></View>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {right}
      </View>
      <View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  back: { marginLeft: -12 },
  title: { flex: 1, fontFamily: MINCHO, fontSize: 24, letterSpacing: 2, color: colors.ink },
  rule: { height: 1, backgroundColor: colors.ink, marginTop: 6 },
});
