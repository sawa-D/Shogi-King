// ルームマッチの画面（ルームコードを使って、友だちと対戦する）
// 「名前とルームコードの入力 → 相手を待つ → 対局 → 結果（再戦）」を、この1つの画面で切り替える
// （通信は画面をまたいで持ち運べないので、1つの画面の中で場面を切り替えている）
import { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, Share, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import OnlineMatch from '../src/OnlineMatch';
import Button from '../src/Button';
import Header from '../src/Header';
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

// ---------- 名前の入力と、「ルームを作る」か「ルームに参加する」かを選ぶ ----------
// 上から順に読めば分かるように、①名前 → ②どちらかを選ぶ、の2段にしている
function Menu({ online }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [nameMsg, setNameMsg] = useState('');   // 名前の欄の下に出す注意
  const [codeMsg, setCodeMsg] = useState('');   // コードの欄の下に出す注意

  // 名前の欄に最初から入れておく名前：
  //   ランダムマッチでニックネームを登録していれば、それを使う。なければ、前にルームマッチで使った名前
  useEffect(() => {
    Promise.all([loadAccount(), loadName()]).then(([acc, last]) => setName((acc && acc.name) || last || ''));
  }, []);

  const digits = code.replace(/\D/g, '');   // 数字以外を取り除いたコード

  function checkName() {
    const n = name.trim();
    if (!n) { setNameMsg('名前を入れてください'); return null; }
    setNameMsg('');
    return n;
  }
  function create() {
    const n = checkName(); if (!n) return;
    online.create(n);
  }
  function join() {
    const n = checkName(); if (!n) return;
    if (digits.length !== 6) { setCodeMsg('ルームコードは6桁の数字です'); return; }
    setCodeMsg('');
    online.join(n, digits);
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* キーボードが出たとき、入力欄が隠れないように画面を持ち上げる */}
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.menu} keyboardShouldPersistTaps="handled">
          <Header title="ルームマッチ" />
          <Text style={styles.lead}>6桁のルームコードを使って、友だちと対戦します。レートは変わりません。</Text>
          {/* 通信のエラー（ルームが見つからない など）は、いちばん目立つここに出す */}
          {!!online.menuMessage && <Text style={styles.warnBox}>{online.menuMessage}</Text>}

          {/* ① 名前（作るときも、参加するときも使う） */}
          <Step n="壱" title="あなたの名前" />
          <TextInput style={styles.input} value={name} onChangeText={t => { setName(t); setNameMsg(''); }} maxLength={12}
            placeholder="12文字まで" placeholderTextColor={colors.muted} autoComplete="nickname" accessibilityLabel="あなたの名前" />
          <Text style={[styles.hint, !!nameMsg && styles.warn]}>{nameMsg || '相手の画面に表示されます'}</Text>

          {/* ② どちらかを選ぶ */}
          <Step n="弐" title="どちらかを選ぶ" />
          <View style={styles.choice}>
            <Text style={styles.choiceTitle}>ルームを作る</Text>
            <Text style={styles.choiceDesc}>ルームコードが出るので、それを相手に伝えます。</Text>
            <Button label="ルームを作る" onPress={create} />
          </View>
          <View style={styles.choice}>
            <Text style={styles.choiceTitle}>ルームに参加する</Text>
            <Text style={styles.choiceDesc}>相手から聞いた6桁のルームコードを入れます。</Text>
            <TextInput style={[styles.input, styles.codeInput]} value={code} onChangeText={t => { setCode(t); setCodeMsg(''); }} maxLength={6}
              keyboardType="number-pad" placeholder="000000" placeholderTextColor={colors.rule} accessibilityLabel="ルームコード（6桁）" />
            {!!codeMsg && <Text style={[styles.hint, styles.warn]}>{codeMsg}</Text>}
            {/* 6桁そろうまでは押せない（押せない理由はボタンの文字で伝える） */}
            <Button label={digits.length === 6 ? '参加する' : `参加する（あと${6 - digits.length}桁）`} onPress={join} disabled={digits.length !== 6} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// 「壱 あなたの名前」のような小見出し
function Step({ n, title }) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepN}>{n}</Text>
      <Text style={styles.stepTitle}>{title}</Text>
    </View>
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
    <SafeAreaView style={styles.screen}>
      <View style={styles.menu}>
        <Header title="ルームマッチ" onBack={online.cancel} />
      </View>
      <View style={styles.center}>
        <Text style={styles.h}>相手を待っています</Text>
        <Text style={styles.sub}>このルームコードを相手に伝えてください</Text>
        <Text style={styles.roomCode} selectable>{online.code}</Text>
        <View style={styles.buttons}>
          <Button label={copied ? 'コピーしました' : 'コードを送る'} onPress={share} />
          <Button label="ルームを閉じる" sub onPress={online.cancel} />
        </View>
        <Text style={[styles.hint, styles.textCenter]}>LINE などでコードを送るために、ほかのアプリに切り替えても大丈夫です</Text>
        {!online.netOk && <Text style={[styles.hint, styles.warn, styles.textCenter]}>接続が切れました。つなぎ直しています…</Text>}
      </View>
    </SafeAreaView>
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
      {!!note && <Text style={[styles.hint, styles.textCenter]}>{note}</Text>}
      <View style={styles.row}>
        <Button label="もう一度対戦する" onPress={online.rematch} disabled={rm[me] || oppGone || !online.netOk} />
        <Button label="タイトルへ" sub onPress={() => router.back()} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex1: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  h: { color: colors.text, fontSize: 20, fontWeight: 'bold' },
  sub: { color: colors.muted, fontSize: 14 },

  // 入力の画面
  menu: { paddingHorizontal: 20, paddingBottom: 32 },
  lead: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 12 },
  warnBox: { color: colors.red, fontSize: 13, fontWeight: 'bold', borderWidth: 1, borderColor: colors.red, padding: 10, marginTop: 12 },
  step: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 24, marginBottom: 8 },
  stepN: { fontFamily: MINCHO, fontSize: 20, color: colors.accent },
  stepTitle: { fontSize: 15, fontWeight: 'bold', color: colors.ink },
  input: {
    color: colors.text, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.ink,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 17,
  },
  codeInput: { letterSpacing: 8, textAlign: 'center', fontSize: 22 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: 'left' },
  warn: { color: colors.red, fontWeight: 'bold' },
  textCenter: { textAlign: 'center' },
  choice: { borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.panel, padding: 14, gap: 8, marginBottom: 12 },
  choiceTitle: { fontFamily: MINCHO, fontSize: 18, color: colors.ink },
  choiceDesc: { color: colors.muted, fontSize: 12, lineHeight: 18 },

  // 待つ画面・対局後
  buttons: { width: 260, gap: 10 },
  roomCode: { color: colors.accent, fontSize: 48, fontFamily: MINCHO, letterSpacing: 8, marginVertical: 8 },
  row: { flexDirection: 'row', gap: 10 },
});
