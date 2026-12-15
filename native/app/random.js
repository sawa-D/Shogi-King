// ランダムマッチの画面
// 「（はじめてなら）ニックネーム登録 → 相手をさがす → 対局 → 結果（レートの増減）」を、この1つの画面で切り替える
import { useState, useEffect } from 'react';
import { View, Text, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import OnlineMatch from '../src/OnlineMatch';
import Button from '../src/Button';
import { useOnline } from '../src/useOnline';
import { useNow } from '../src/Clock';
import { loadAccount, registerAccount, forgetAccount } from '../src/account';
import { loadName } from '../src/online';
import { colors, MINCHO } from '../src/colors';

export default function RandomMatch() {
  const online = useOnline();
  const [account, setAccount] = useState(undefined);   // undefined … 読み込み中、null … まだ登録していない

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
    return <Searching online={online} />;
  }
  // さがすのをやめた・エラーになった
  return (
    <Center>
      <Text style={styles.title}>ランダムマッチ</Text>
      <Text style={styles.sub}>{account.name} さん</Text>
      {!!online.menuMessage && <Text style={styles.warn}>{online.menuMessage}</Text>}
      <View style={styles.buttons}>
        <Button label="相手をさがす" onPress={() => online.findMatch(account)} />
        <Button label="戻る" sub onPress={() => router.back()} />
      </View>
    </Center>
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
function Searching({ online }) {
  const now = useNow(0, true);   // 待った秒数を出すため、0.25秒ごとに描き直す
  const sec = Math.max(0, Math.floor((now - online.searchStart) / 1000));
  return (
    <Center>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={styles.h}>{online.phase === 'searching' ? '対戦相手をさがしています…' : '相手が見つかりました！'}</Text>
      <Text style={styles.sub}>{sec}秒</Text>
      {online.phase === 'searching' && <Button label="やめる" sub onPress={online.cancelSearch} />}
    </Center>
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
