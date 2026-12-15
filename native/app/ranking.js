// ランキングの画面（上位5人と、自分の成績）
// 自分のアカウントの削除もここからできる（App Store のルール：アプリで作ったアカウントは、アプリで削除できること）
import { useState, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Button from '../src/Button';
import { loadAccount, fetchRanking, deleteAccount } from '../src/account';
import { confirmDialog } from '../src/confirm';
import { colors, MINCHO } from '../src/colors';

// 順位は、昔の書類で使う漢数字（大字）で書く
const KANJI = ['壱', '弐', '参', '肆', '伍'];

export default function Ranking() {
  const [account, setAccount] = useState(null);
  const [data, setData] = useState(null);     // サーバーから届いたランキング
  const [error, setError] = useState('');

  // 画面が表示されるたびに読み直す
  useFocusEffect(useCallback(() => {
    let alive = true;   // 読み込み中に画面を閉じたら、結果を使わない
    (async () => {
      const acc = await loadAccount();
      const res = await fetchRanking(acc && acc.token);
      if (!alive) return;
      setAccount(acc);
      if (res.error) setError(res.error); else { setData(res); setError(''); }
    })();
    return () => { alive = false; };
  }, []));

  function remove() {
    confirmDialog('アカウントを削除しますか？', 'ニックネーム・レート・対戦の記録が消え、元に戻せません', '削除する', async () => {
      const res = await deleteAccount(account);
      if (res.error) { setError(res.error); return; }
      setAccount(null);
      setData(d => d && { ...d, me: null });
    });
  }

  if (!data && !error) return <View style={styles.loading}><ActivityIndicator color={colors.accent} /></View>;

  const me = data && data.me;
  const rules = data ? data.rules : { minGames: 5, activeDays: 30 };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {!!error && <Text style={styles.warn}>{error}</Text>}

      <Text style={styles.h}>上位5人</Text>
      {data && data.top.length === 0 && <Text style={styles.muted}>まだランキングに載っている人はいません</Text>}
      {data && data.top.map((u, i) => (
        <View key={i} style={[styles.row, me && me.rank && u.name === me.name && styles.rowMe]}>
          <Text style={[styles.rank, u.rank <= 3 && styles.top3]}>{KANJI[u.rank - 1] ?? u.rank}</Text>
          <Text style={styles.name} numberOfLines={1}>{u.name}</Text>
          <Text style={styles.rating}>{u.rating}</Text>
          <Text style={styles.games}>{u.wins}勝{u.games - u.wins}敗</Text>
        </View>
      ))}

      <Text style={styles.h}>あなたの成績</Text>
      {me ? (
        <View style={styles.box}>
          <Text style={styles.meName}>{me.name}</Text>
          <Text style={styles.meLine}>レート {me.rating}　{me.wins}勝{me.games - me.wins}敗</Text>
          <Text style={styles.meLine}>
            {me.rank ? `${me.rank}位` : me.needGames > 0 ? `あと${me.needGames}戦でランキングに載ります` : `最近${rules.activeDays}日間の対戦がないため、ランキングに載っていません`}
          </Text>
        </View>
      ) : (
        <View style={styles.box}>
          <Text style={styles.muted}>ランダムマッチで対戦すると、ランキングに参加できます</Text>
          <Button label="ランダムマッチへ" small onPress={() => router.replace('/random')} />
        </View>
      )}

      <Text style={styles.note}>
        ・ランダムマッチの勝ち負けでレートが上がり下がりします（はじめは1500）{'\n'}
        ・{rules.minGames}戦以上していて、最近{rules.activeDays}日間に対戦した人がランキングに載ります{'\n'}
        ・ルームコードの対戦とCPU戦は、レートに関係しません
      </Text>

      {account && (
        <View style={styles.danger}>
          <Button label="アカウントを削除" small sub onPress={remove} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 48, gap: 0 },
  h: { color: colors.muted, fontSize: 12, letterSpacing: 2, marginTop: 14, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.ink },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56,
    paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.rule,
  },
  rowMe: { backgroundColor: colors.panel, borderLeftWidth: 3, borderLeftColor: colors.accent },
  rank: { color: colors.muted, fontSize: 20, fontFamily: MINCHO, width: 28, textAlign: 'center' },
  top3: { color: colors.accent, fontSize: 24 },
  name: { color: colors.text, fontSize: 15, fontWeight: 'bold', flex: 1 },
  rating: { color: colors.text, fontSize: 20, fontFamily: MINCHO, fontVariant: ['tabular-nums'] },
  games: { color: colors.muted, fontSize: 11, width: 62, textAlign: 'right' },
  box: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.ink, padding: 16, gap: 6, alignItems: 'flex-start' },
  meName: { color: colors.text, fontSize: 17, fontWeight: 'bold' },
  meLine: { color: colors.text, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 13 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 19, marginTop: 12 },
  warn: { color: colors.red, fontSize: 14 },
  danger: { marginTop: 24, alignItems: 'center' },
});
