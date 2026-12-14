// 起きたことの記録を表示する部品（Web 版と同じく、画面のいちばん下に新しい順で4行）
import { View, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

// max … 表示する行数（ふつうは4行。画面の高さが小さい端末では2行）
// 行数が少ないときも、max 行分の高さを最初からとっておく（ログが増えても、ほかの部品の位置が動かないように）
const LINE_HEIGHT = 16;
export default function Log({ lines, max = 4 }) {
  const shown = lines.length ? lines.slice(0, max) : ['対局開始！'];
  return (
    <View style={[styles.box, { height: max * LINE_HEIGHT }]}>
      {shown.map((line, i) => (
        // 同じ文章が何度も出ることがあるので、文章ではなく「何行目か」を key にする
        <Text key={i} style={[styles.line, i === 0 && styles.newest]} numberOfLines={1}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    overflow: 'hidden',
    paddingHorizontal: 2,
  },
  line: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: LINE_HEIGHT,
  },
  newest: {
    color: colors.text,   // いちばん新しい行だけ明るく
  },
});
