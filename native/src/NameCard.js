// 名札：ニックネームと今のレート（タイトル画面と、ランダムマッチの画面で使う）
// 受け取るもの（props）
//   name     … ニックネーム（null なら、登録の案内を出す）
//   rating   … 今のレート（読み込み中・読めないときは null → 「—」）
//   onPress  … 押したとき（なければ押せない名札）
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { colors, MINCHO } from './colors';

export default function NameCard({ name, rating, onPress, style }) {
  const label = name ? `${name}、レート ${rating ?? '読み込み中'}` : 'ニックネームを登録する';
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && onPress && styles.pressed, style]} onPress={onPress} disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label}>
      <View style={styles.left}>
        <Text style={styles.label}>棋士名</Text>
        {name
          ? <Text style={styles.name} numberOfLines={1}>{name}</Text>
          : <Text style={styles.empty}>ランダムマッチで名前を登録すると、レートが付きます</Text>}
      </View>
      {name ? (
        <View style={styles.right}>
          <Text style={styles.label}>レート</Text>
          <Text style={styles.rating}>{rating ?? '—'}</Text>
        </View>
      ) : onPress ? <Icon name="next" size={18} color={colors.muted} width={2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    minHeight: 64, paddingVertical: 10, paddingHorizontal: 16,
    borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.panel,
  },
  pressed: { opacity: 0.6 },
  left: { flex: 1, minWidth: 0, gap: 2 },
  right: { alignItems: 'flex-end', gap: 2 },
  label: { fontSize: 11, letterSpacing: 2, color: colors.muted },
  name: { fontSize: 18, fontWeight: 'bold', color: colors.ink },
  rating: { fontFamily: MINCHO, fontSize: 26, lineHeight: 30, color: colors.accent },
  empty: { fontSize: 13, color: colors.ink },
});
