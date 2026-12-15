// オンライン対戦の画面
// 「名前とルームコードの入力 → 相手を待つ → 対局 → 結果（再戦）」を、この1つの画面で切り替える
// （通信は画面をまたいで持ち運べないので、1つの画面の中で場面を切り替えている）
import { useState, useEffect } from 'react';
import { View, Text, TextInput, Share, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import OnlineMatch from '../src/OnlineMatch';
import Button from '../src/Button';
import { useOnline } from '../src/useOnline';
import { loadName } from '../src/online';
import { loadAccount } from '../src/account';
import { colors, MINCHO } from '../src/colors';

export default function Online() {
  const online = useOnline();

  if (online.phase === 'game') return <OnlineMatchScreen online={online} />;
  if (online.phase === 'waiting') return <Waiting online={online} />;
  if (online.phase === 'creating' || online.phase === 'joining') {
    return (
      <Center>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.h}>{online.phase === 'creating' ? 'ルームを作っています…' : `ルーム ${online.code} に参加しています…`}</Text>
        <Button label="やめる" sub onPress={online.cancel} />
      </Center>
    );
  }
  return <Menu online={online} />;
}

// 画面の真ん中に並べる入れ物
function Center({ children }) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>{children}</View>
    </SafeAreaView>
  );
}

// ---------- 名前とルームコードの入力 ----------
function Menu({ online }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  // 前に使った名前を入れておく
  // 名前の欄に最初から入れておく名前：
  //   ランダムマッチでニックネームを登録していれば、それを使う。なければ、前にルーム対戦で使った名前
  useEffect(() => {
    Promise.all([loadAccount(), loadName()]).then(([acc, last]) => setName((acc && acc.name) || last || ''));
  }, []);

  const message = msg || online.menuMessage;

  function checkName() {
    const n = name.trim();
    if (!n) { setMsg('名前を入れてください'); return null; }
    return n;
  }
  function create() {
    const n = checkName(); if (!n) return;
    setMsg('');
    online.create(n);
  }
  function join() {
    const n = checkName(); if (!n) return;
    const c = code.replace(/\D/g, '');   // 数字以外を取り除く
    if (c.length !== 6) { setMsg('ルームコードは6桁の数字です'); return; }
    setMsg('');
    online.join(n, c);
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* キーボードが出たとき、入力欄が隠れないように画面を持ち上げる */}
      <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={styles.title}>オンライン対戦</Text>

        <View style={styles.form}>
          <Text style={styles.label}>名前</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={12}
            placeholder="12文字まで" placeholderTextColor={colors.muted} autoComplete="nickname" />
        </View>
        <View style={styles.buttons}>
          <Button label="ルームを作る" onPress={create} />
        </View>

        <Text style={styles.or}>または</Text>

        <View style={styles.form}>
          <Text style={styles.label}>ルームコード（6桁）</Text>
          <TextInput style={[styles.input, styles.codeInput]} value={code} onChangeText={setCode} maxLength={6}
            keyboardType="number-pad" placeholder="123456" placeholderTextColor={colors.muted} />
        </View>
        <View style={styles.buttons}>
          <Button label="参加する" onPress={join} />
          <Button label="戻る" sub onPress={() => router.back()} />
        </View>

        <Text style={styles.warn}>{message}</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- 相手を待つ ----------
function Waiting({ online }) {
  const [copied, setCopied] = useState(false);
  // Share … スマホの「共有」画面を出す（LINE などでコードを送れる）
  // パソコンのブラウザなど「共有」がないときは、文章をコピーする
  function share() {
    const message = `Shogi King で対戦しよう！ ルームコード：${online.code}`;
    const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && navigator.share);
    if (canShare) { Share.share({ message }).catch(() => {}); return; }
    try { navigator.clipboard.writeText(message); setCopied(true); } catch (e) {}
  }
  return (
    <Center>
      <Text style={styles.h}>相手を待っています</Text>
      <Text style={styles.sub}>このルームコードを相手に伝えてください</Text>
      <Text style={styles.roomCode} selectable>{online.code}</Text>
      <View style={styles.buttons}>
        <Button label={copied ? 'コピーしました' : 'コードを送る'} onPress={share} />
        <Button label="やめる" sub onPress={online.cancel} />
      </View>
      <Text style={styles.hint}>LINE などでコードを送るために、ほかのアプリに切り替えても大丈夫です</Text>
      {!online.netOk && <Text style={styles.warn}>接続が切れました。つなぎ直しています…</Text>}
    </Center>
  );
}

// ---------- 対局 ----------
function OnlineMatchScreen({ online }) {
  return <OnlineMatch online={online} resultExtra={<Rematch online={online} />} />;
}

// 対局後：再戦
function Rematch({ online }) {
  const { me, room } = online;
  const rm = room.rematch || [false, false];
  const opp = room.players[1 - me];
  const oppGone = !opp || !opp.connected;
  let note = '';
  if (oppGone) note = '相手は退出しました';
  else if (rm[me]) note = '相手の返事を待っています…';
  else if (rm[1 - me]) note = `${opp.name}さんが再戦を希望しています`;

  return (
    <>
      {!!note && <Text style={styles.hint}>{note}</Text>}
      <View style={styles.row}>
        <Button label="もう一度対戦する" onPress={online.rematch} disabled={rm[me] || oppGone || !online.netOk} />
        <Button label="タイトルへ" sub onPress={() => router.back()} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: colors.ink, fontSize: 28, fontFamily: MINCHO, letterSpacing: 2, marginBottom: 12 },
  h: { color: colors.text, fontSize: 20, fontWeight: 'bold' },
  sub: { color: colors.muted, fontSize: 14 },
  form: { width: 260, gap: 4 },
  label: { color: colors.muted, fontSize: 13 },
  input: {
    color: colors.text, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.ink,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 17,
  },
  codeInput: { letterSpacing: 6, textAlign: 'center' },
  buttons: { width: 260, gap: 10 },
  or: { color: colors.muted, marginVertical: 8 },
  warn: { color: colors.red, fontSize: 14, minHeight: 20, textAlign: 'center' },
  roomCode: { color: colors.accent, fontSize: 48, fontFamily: MINCHO, letterSpacing: 8, marginVertical: 8 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
});
