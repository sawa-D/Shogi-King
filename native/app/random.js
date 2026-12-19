// ランダムマッチの画面
// 「（はじめてなら）ニックネーム登録 → 相手をさがす → 対局 → 結果（レートの増減）」を、この1つの画面で切り替える
import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, Animated, Easing, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import OnlineMatch from '../src/OnlineMatch';
import Button from '../src/Button';
import Header from '../src/Header';
import { useOnline } from '../src/useOnline';
import { useNow } from '../src/Clock';
import { loadAccount, registerAccount, forgetAccount, fetchRanking } from '../src/account';
import NameCard from '../src/NameCard';
import { TextLink, PRIVACY_URL } from '../src/links';
import { loadName } from '../src/online';
import { colors, MINCHO } from '../src/colors';

export default function RandomMatch() {
  const online = useOnline();
  const [account, setAccount] = useState(undefined);   // undefined … 読み込み中、null … まだ登録していない
  const [rating, setRating] = useState(null);          // 名札に出す今のレート（読み込むまでは null）

  // さがし始めるたびに、今のレートをサーバーに聞き直す（対局のあと、レートが変わっているため）
  useEffect(() => {
    if (!account || online.phase !== 'searching') return;
    fetchRanking(account.token).then(res => { if (res && res.me) setRating(res.me.rating); }).catch(() => {});
  }, [account, online.phase]);

  // 画面を開いたら、保存してあるアカウントを読む。登録済みなら、すぐにさがし始める
  useEffect(() => {
    loadAccount().then(acc => {
      setAccount(acc);
      if (acc) online.findMatch(acc);
    });
  }, []);

  // サーバーにアカウントがなかった（削除された など）→ スマホの記録も消して、登録からやり直す
  useEffect(() => {
    if (online.authError) { forgetAccount(); setAccount(null); }
  }, [online.authError]);

  if (account === undefined) return <SafeAreaView style={styles.screen} />;
  if (account === null) {
    return <Register onDone={acc => { setAccount(acc); online.findMatch(acc); }} message={online.menuMessage} />;
  }
  if (online.phase === 'game') {
    return <OnlineMatch online={online} resultExtra={<Result online={online} onAgain={() => online.findMatch(account)} />} />;
  }
  if (online.phase === 'searching' || online.phase === 'joining' || online.phase === 'waiting') {
    return <Searching online={online} account={account} rating={rating} />;
  }
  // さがすのをやめた・エラーになった
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.headWrap}>
        <Header title="ランダムマッチ" />
        <NameCard name={account.name} rating={rating} style={styles.nameCard} />
      </View>
      <View style={styles.center}>
        <WaitMark char="待" spinning={false} />
        {!!online.menuMessage && <Text style={styles.warn}>{online.menuMessage}</Text>}
        <Button label="相手をさがす" style={styles.waitButton} onPress={() => online.findMatch(account)} />
      </View>
    </SafeAreaView>
  );
}

// 画面の真ん中に並べる入れ物
function Center({ children }) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>{children}</View>
    </SafeAreaView>
  );
}

// ---------- ニックネーム登録（はじめての1回だけ） ----------
function Register({ onDone, message }) {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // ルーム対戦で使った名前があれば、最初から入れておく
  useEffect(() => { loadName().then(n => setName(n)); }, []);

  async function submit() {
    setBusy(true);
    setMsg('');
    const res = await registerAccount(name);
    setBusy(false);
    if (res.error) { setMsg(res.error); return; }
    onDone(res);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={styles.title}>ニックネーム登録</Text>
        <Text style={styles.sub}>ランダムマッチとランキングで表示される名前です</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={12}
          placeholder="12文字まで" placeholderTextColor={colors.muted} autoFocus />
        <Text style={styles.hint}>ほかの人と同じ名前や、ふさわしくない言葉は使えません。{'\n'}あとから名前は変えられません。</Text>
        {/* 登録する前に、どんな情報を保存するかを読めるようにしておく */}
        <Text style={styles.hint}>登録すると、ニックネームとレートがサーバーに保存されます（<TextLink url={PRIVACY_URL}>プライバシーポリシー</TextLink>）</Text>
        <View style={styles.buttons}>
          <Button label={busy ? '登録しています…' : '登録して対戦する'} onPress={submit} disabled={busy || !name.trim()} />
          <Button label="戻る" sub onPress={() => router.back()} />
        </View>
        <Text style={styles.warn}>{msg || message}</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- 相手をさがしている ----------
function Searching({ online, account, rating }) {
  const now = useNow(0, true);   // 待った秒数を出すため、0.25秒ごとに描き直す
  const sec = Math.max(0, Math.floor((now - online.searchStart) / 1000));
  const searching = online.phase === 'searching';
  // やめる：さがすのをやめて、ホームに戻る
  function quit() {
    if (searching) online.cancelSearch();
    router.back();
  }
  return (
    <SafeAreaView style={styles.screen}>
      {/* 左上の戻る：さがすのをやめてからタイトルへ */}
      <View style={styles.headWrap}>
        <Header title="ランダムマッチ" onBack={quit} />
        {/* 自分の名札（ニックネームと今のレート） */}
        <NameCard name={account.name} rating={rating} style={styles.nameCard} />
      </View>
      <View style={styles.center}>
        {/* さがしている間は「待」のまわりの朱の線が回る。見つかったら「対」になり、輪が朱で閉じる */}
        <WaitMark char={searching ? '待' : '対'} spinning={searching} found={!searching} />
        <Text style={styles.waitTitle}>{searching ? '対戦相手をさがしています' : '相手が見つかりました'}</Text>
        <Text style={styles.sub}>{sec}秒</Text>
        {searching
          ? <Button label="やめる" sub style={styles.waitButton} onPress={quit} />
          : <View style={styles.waitButtonSpace} />}
      </View>
    </SafeAreaView>
  );
}

// 二重丸の中に1文字（デザイン案と同じ形）
//   外の細い墨の丸 → 内側の太い輪（薄い色の輪の上に、朱の線が4分の1だけ乗っている）
//   spinning … 朱の線をくるくる回す　found … 輪を全部朱にする
function WaitMark({ char, spinning, found }) {
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!spinning) return;
    // 学習ポイント：Animated.loop で「0 → 1 を 1.2 秒で」をくり返す。
    // 0〜1 を 0〜360度に読みかえて（interpolate）、回転に使う
    const loop = Animated.loop(Animated.timing(turn, {
      toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: false,
    }));
    loop.start();
    return () => { loop.stop(); turn.setValue(0); };
  }, [spinning]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={styles.outer} accessible accessibilityLabel={found ? '相手が見つかりました' : '対戦相手をさがしています'}>
      <View style={[styles.ring, found && styles.ringFound]} />
      {spinning && <Animated.View style={[styles.ring, styles.arc, { transform: [{ rotate }] }]} />}
      <Text style={[styles.waitChar, found && styles.waitCharFound]}>{char}</Text>
    </View>
  );
}

// ---------- 対局後：レートの増減と「もう一度さがす」 ----------
function Result({ online, onAgain }) {
  const { me, room } = online;
  const r = room.result;
  return (
    <>
      {r ? (
        <Text style={styles.rating}>
          レート {r.ratings[me]}
          <Text style={r.deltas[me] >= 0 ? styles.up : styles.down}>（{r.deltas[me] >= 0 ? '+' : ''}{r.deltas[me]}）</Text>
        </Text>
      ) : (
        <Text style={styles.hint}>レートを計算しています…</Text>
      )}
      <View style={styles.row}>
        <Button label="もう一度さがす" onPress={onAgain} />
        <Button label="タイトルへ" sub onPress={() => router.back()} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headWrap: { paddingHorizontal: 20 },
  nameCard: { marginTop: 16 },
  // さがしている画面
  outer: {
    width: 150, height: 150, borderRadius: 75, borderWidth: 1, borderColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  ring: {
    position: 'absolute', top: 10, left: 10, right: 10, bottom: 10, borderRadius: 65,
    borderWidth: 3, borderColor: colors.rule,
  },
  // 上の辺だけ朱にした輪。これを回すと、朱の線が輪の上を回って見える
  arc: { borderColor: 'transparent', borderTopColor: colors.accent },
  ringFound: { borderColor: colors.accent },
  waitChar: { fontFamily: MINCHO, fontSize: 44, color: colors.ink },
  waitCharFound: { color: colors.accent },
  waitTitle: { fontFamily: MINCHO, fontSize: 20, letterSpacing: 2, color: colors.ink, textAlign: 'center' },
  waitButton: { minWidth: 160, marginTop: 10 },
  waitButtonSpace: { height: 58 },   // ボタンが消えても、上の文字の位置が動かないように
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: colors.ink, fontSize: 28, fontFamily: MINCHO, letterSpacing: 2 },
  h: { color: colors.text, fontSize: 18, fontWeight: 'bold' },
  sub: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  input: {
    width: 260, color: colors.text, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.ink,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 17,
  },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  buttons: { width: 260, gap: 10, marginTop: 8 },
  warn: { color: colors.red, fontSize: 14, minHeight: 20, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  rating: { color: colors.text, fontSize: 16, fontWeight: 'bold' },
  up: { color: colors.red },
  down: { color: colors.ai },
});
