// 起きたことの記録を表示する部品
// ScrollView … 中身が枠より大きいとき、指でスクロールできる入れ物
import { ScrollView, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

export default function Log({ lines, first }) {
  return (
    <ScrollView style={styles.box} contentContainerStyle={styles.content}>
      {lines.length === 0 && <Text style={[styles.line, styles.newest]}>対局開始！ {first === 0 ? 'あなたが先手です' : 'CPU が先手です'}</Text>}
      {lines.map((line, i) => (
        // 一番新しい行（先頭）だけ明るくする
        <Text key={logKey(lines, i)} style={[styles.line, i === 0 && styles.newest]}>
          {line}
        </Text>
      ))}
    </ScrollView>
  );
}

// 同じ文章が何度も出ることがあるので、「後ろから数えて何番目か」を key にする
// （新しい行が先頭に増えても、古い行の key は変わらない）
const logKey = (lines, i) => lines.length - i;

const styles = StyleSheet.create({
  box: {
    width: '100%',
    maxHeight: 64,
    backgroundColor: colors.panel,
    borderRadius: 8,
  },
  content: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  line: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  newest: {
    color: colors.text,
  },
});
