// タイトル画面（デザイン「墨と朱」）
// 上から：小さな見出しとアイコン → 縦書きの「将棋王」 → 名札（ニックネームとレート） → メニュー
import { useState, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { loadPlayDeck } from '../src/storage';
import { loadAccount, fetchRanking } from '../src/account';
import { hasUnreadNews, hasNewsDot, APP_VERSION } from '../src/news';
import SoundButton from '../src/SoundButton';
import { Icon, IconButton } from '../src/Icon';
import Button from '../src/Button';
import { colors, MINCHO } from '../src/colors';

export default function Title() {
  const [deckName, setDeckName] = useState('');
  const [newsDot, setNewsDot] = useState(false);   // お知らせボタンの朱の点
  const [account, setAccount] = useState(null);    // 登録したニックネーム（未登録なら null）
  const [rating, setRating] = useState(null);      // 今のレート（読み込み中・読めないときは null）
  const { height } = useWindowDimensions();
  const short = height < 720;                       // 背の低い画面（iPhone SE など）は、題字を小さくする

  // この画面が表示されるたびに（ほかの画面から戻ってきたときも）、表示を読み直す
  // useEffect は「最初の1回」だけなので、ここでは useFocusEffect を使う
  useFocusEffect(
    useCallback(() => {
      loadPlayDeck().then(deck => setDeckName(deck.name));
      hasNewsDot().then(setNewsDot);
      // アップデート後の最初の1回だけ、お知らせを出す（見たら既読になるので、次からは出ない）
      hasUnreadNews().then(unread => { if (unread) router.push('/news?popup=1'); });
      // 名札：ニックネームはスマホに保存してあるものを出し、レートはサーバーに聞く
      loadAccount().then(acc => {
        setAccount(acc);
        if (!acc) return;
        fetchRanking(acc.token)
          .then(res => { if (res && res.me) setRating(res.me.rating); })
          .catch(() => {});   // 通信できなくても、名札の名前だけは出しておく
      });
    }, [])
  );

  const titleSize = short ? 60 : 80;

  return (
    <SafeAreaView style={styles.screen}>
      {/* いちばん上：小さな英字と、お知らせ・ルール・音のアイコン */}
      <View style={styles.header}>
        <Text style={styles.brand}>SHOGI KING</Text>
        <View style={styles.icons}>
          <IconButton name="bell" label="お知らせ" dot={newsDot} onPress={() => router.push('/news')} />
          <IconButton name="book" label="ルール" onPress={() => router.push('/rules')} />
          <SoundButton />
        </View>
      </View>

      {/* 題字：判子・縦書きの「将棋王」・副題。React Native には縦書きがないので、1文字ずつ縦に並べる */}
      <View style={styles.hero}>
        <View style={styles.heroRow}>
        <View style={styles.sealWrap}>
          <View style={styles.seal}>
            <Text style={styles.sealText}>KING{'\n'}OF{'\n'}SHOGI</Text>
          </View>
        </View>
        <Vertical text="将棋王" style={[styles.h1, { fontSize: titleSize, lineHeight: titleSize * 1.08 }]} />
        <View style={styles.taglineWrap}>
          <Vertical text="駒と札の頭脳戦" style={[styles.tagline, short && { fontSize: 12, lineHeight: 17 }]} />
        </View>
        </View>
      </View>

      {/* 名札：ニックネームと今のレート。未登録のときは、登録の案内を出す */}
      <Pressable style={styles.card} onPress={() => router.push(account ? '/ranking' : '/random')}
        accessibilityRole="button" accessibilityLabel={account ? `${account.name}、レート ${rating ?? '読み込み中'}` : 'ニックネームを登録する'}>
        {account ? (
          <>
            <View style={styles.cardLeft}>
              <Text style={styles.cardLabel}>棋士名</Text>
              <Text style={styles.cardName} numberOfLines={1}>{account.name}</Text>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.cardLabel}>レート</Text>
              <Text style={styles.cardRating}>{rating ?? '—'}</Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.cardLeft}>
              <Text style={styles.cardLabel}>棋士名</Text>
              <Text style={styles.cardEmpty}>ランダムマッチで名前を登録すると、レートが付きます</Text>
            </View>
            <Icon name="next" size={18} color={colors.muted} width={2} />
          </>
        )}
      </Pressable>

      {/* メニュー。壱・弐・参…は、昔の書類で使う数字（漢数字の大字） */}
      <View style={styles.nav}>
        <Row num="壱" big label="ランダムマッチ" desc="見知らぬ相手と腕くらべ" onPress={() => router.push('/random')} />
        <Row num="弐" label="ルームマッチ" desc="ルームコードで友だちと対戦" onPress={() => router.push('/online')} />
        <View style={[styles.row, styles.rowMid]}>
          <Text style={styles.num}>参</Text>
          <Text style={[styles.label, styles.flex1]}>CPUと対戦</Text>
          <Button label="先攻" small sub style={styles.cpuButton} onPress={() => router.push('/game?first=0')} />
          <Button label="後攻" small sub style={styles.cpuButton} onPress={() => router.push('/game?first=1')} />
        </View>
        <View style={styles.grid}>
          <Pressable style={({ pressed }) => [styles.cell, styles.cellLeft, pressed && styles.pressed]} onPress={() => router.push('/deck')} accessibilityRole="button">
            <Text style={styles.numSmall}>肆</Text><Text style={styles.cellLabel}>Myデッキ</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.cell, styles.cellRight, pressed && styles.pressed]} onPress={() => router.push('/ranking')} accessibilityRole="button">
            <Text style={styles.numSmall}>伍</Text><Text style={styles.cellLabel}>ランキング</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.foot}>使用デッキ：{deckName}</Text>
        {/* __DEV__ … 開発中（npx expo start で動かしているとき）だけ true。ストアに出すアプリでは false */}
        {__DEV__ && <Text style={styles.foot} onPress={() => router.push('/fx-test')}>演出の確認</Text>}
        <Text style={styles.foot}>v{APP_VERSION}</Text>
      </View>
    </SafeAreaView>
  );
}

// 縦書き：文字を1つずつ、上から下へ並べる
function Vertical({ text, style }) {
  return (
    <View accessible accessibilityLabel={text}>
      {[...text].map((ch, i) => <Text key={i} style={style}>{ch}</Text>)}
    </View>
  );
}

// メニューの1行（番号・名前・説明・矢印）
function Row({ num, label, desc, big, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [styles.row, big ? styles.rowBig : styles.rowMid, pressed && styles.pressed]}>
      <Text style={[styles.num, big && styles.numBig]}>{num}</Text>
      <View style={styles.flex1}>
        <Text style={[styles.label, big && styles.labelBig]}>{label}</Text>
        {!!desc && <Text style={styles.desc}>{desc}</Text>}
      </View>
      <Icon name="next" size={big ? 20 : 18} color={big ? colors.accent : colors.muted} width={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24, paddingBottom: 12 },
  flex1: { flex: 1 },
  pressed: { opacity: 0.55 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: -10 },
  brand: { fontSize: 11, letterSpacing: 3.5, color: colors.muted },
  icons: { flexDirection: 'row', gap: 2 },

  // 題字の段：残った高さを使い、真ん中に置く
  hero: { flex: 1, minHeight: 0, justifyContent: 'center', alignItems: 'center' },
  heroRow: { flexDirection: 'row', gap: 18 },   // 高さは題字で決まる。判子は下の端、副題は上の端にそろえる
  sealWrap: { justifyContent: 'flex-end', paddingBottom: 6 },
  seal: {
    width: 58, height: 58, borderWidth: 3, borderColor: colors.accent, borderRadius: 6,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }],
  },
  sealText: { fontFamily: MINCHO, fontSize: 13, lineHeight: 14, color: colors.accent, textAlign: 'center' },
  h1: { fontFamily: MINCHO, color: colors.ink, textAlign: 'center' },
  taglineWrap: { paddingTop: 12 },   // 副題は、題字の上の端にそろえる
  tagline: { fontFamily: MINCHO, fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center' },

  // 名札
  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    minHeight: 64, paddingVertical: 10, paddingHorizontal: 16,
    borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.panel,
  },
  cardLeft: { flex: 1, minWidth: 0, gap: 2 },
  cardRight: { alignItems: 'flex-end', gap: 2 },
  cardLabel: { fontSize: 11, letterSpacing: 2, color: colors.muted },
  cardName: { fontSize: 18, fontWeight: 'bold', color: colors.ink },
  cardRating: { fontFamily: MINCHO, fontSize: 26, lineHeight: 30, color: colors.accent },
  cardEmpty: { fontSize: 13, color: colors.ink },

  // メニュー
  nav: { marginTop: 16, borderTopWidth: 1, borderTopColor: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderBottomColor: colors.rule },
  rowBig: { minHeight: 68 },
  rowMid: { minHeight: 60, gap: 12 },
  num: { fontFamily: MINCHO, fontSize: 20, color: colors.muted, width: 28 },
  numBig: { fontSize: 22, color: colors.accent },
  label: { fontSize: 16, fontWeight: 'bold', color: colors.ink },
  labelBig: { fontSize: 19 },
  desc: { fontSize: 12, color: colors.muted, marginTop: 2 },
  cpuButton: { minWidth: 56, minHeight: 44 },
  grid: { flexDirection: 'row' },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.rule },
  cellLeft: { borderRightWidth: 1, borderRightColor: colors.rule },
  cellRight: { paddingLeft: 16 },
  numSmall: { fontFamily: MINCHO, fontSize: 18, color: colors.muted },
  cellLabel: { fontSize: 15, fontWeight: 'bold', color: colors.ink },

  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  foot: { fontSize: 11, color: colors.muted },
});
