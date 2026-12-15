// お知らせの画面
//   /news?popup=1 … アップデート後の最初の1回：いちばん新しいお知らせだけを出す
//   /news         … これまでのお知らせの一覧
// 下からせり上がる「モーダル」の画面として出す（_layout.js で設定）
import { useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { NEWS, markNewsSeen, markNewsListSeen } from '../src/news';
import { colors, MINCHO } from '../src/colors';

export default function News() {
  const popup = useLocalSearchParams().popup === '1';

  // 開いたら既読にする（ポップアップは「見た」、一覧は「赤い点も消す」）
  useEffect(() => {
    if (popup) markNewsSeen(); else markNewsListSeen();
  }, [popup]);

  const list = popup ? NEWS.slice(0, 1) : NEWS;

  return (
    <View style={styles.screen}>
      <View style={styles.head}>
        <Text style={styles.title}>{popup ? 'アップデートのお知らせ' : 'お知らせ'}</Text>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {list.map(n => <NewsItem key={n.version} n={n} />)}
        {popup && NEWS.length > 1 && (
          // 「過去のお知らせ」：今の画面を一覧に置き換える（戻るとタイトルへ）
          <Pressable onPress={() => router.replace('/news')}>
            <Text style={styles.link}>過去のお知らせを見る</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function NewsItem({ n }) {
  return (
    <View style={styles.item}>
      <View style={styles.itemHead}>
        <Text style={styles.ver}>v{n.version}</Text>
        <Text style={styles.date}>{n.date.replace(/-/g, '/')}</Text>
      </View>
      <Text style={styles.h}>{n.title}</Text>
      {n.items.map((item, i) => <Text key={i} style={styles.li}>・{item}</Text>)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  title: { color: colors.ink, fontSize: 20, fontFamily: MINCHO, letterSpacing: 2 },
  close: { position: 'absolute', right: 16, top: 10, padding: 4 },
  closeText: { color: colors.text, fontSize: 26 },
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  item: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.rule, gap: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  ver: { color: colors.accent, fontWeight: 'bold', fontSize: 13 },
  date: { color: colors.muted, fontSize: 12 },
  h: { color: colors.text, fontSize: 16, fontWeight: 'bold', marginVertical: 2 },
  li: { color: colors.text, fontSize: 13, lineHeight: 21 },
  link: { color: colors.accent, textAlign: 'center', marginTop: 20, textDecorationLine: 'underline' },
});
