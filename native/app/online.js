// オンライン対戦の画面
// 「名前とルームコードの入力 → 相手を待つ → 対局 → 結果（再戦）」を、この1つの画面で切り替える
// （通信は画面をまたいで持ち運べないので、1つの画面の中で場面を切り替えている）
import { useState, useEffect } from 'react';
import { View, Text, TextInput, Share, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import MatchView from '../src/MatchView';
import Button from '../src/Button';
import { useOnline } from '../src/useOnline';
import { useNow } from '../src/Clock';
import { loadName } from '../src/online';
import { confirmDialog } from '../src/confirm';
import { colors } from '../src/colors';

export default function Online() {
  const online = useOnline();

  if (online.phase === 'game') return <OnlineMatch online={online} />;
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
  useEffect(() => { loadName().then(n => setName(n)); }, []);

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
  // Share … スマホの「共有」画面を出す（LINE などでコードを送れる）
  function share() {
    Share.share({ message: `Shogi King で対戦しよう！ ルームコード：${online.code}` });
  }
  return (
    <Center>
      <Text style={styles.h}>相手を待っています</Text>
      <Text style={styles.sub}>このルームコードを相手に伝えてください</Text>
      <Text style={styles.roomCode} selectable>{online.code}</Text>
      <View style={styles.buttons}>
        <Button label="コードを送る" onPress={share} />
        <Button label="やめる" sub onPress={online.cancel} />
      </View>
      <Text style={styles.hint}>LINE などでコードを送るために、ほかのアプリに切り替えても大丈夫です</Text>
      {!online.netOk && <Text style={styles.warn}>接続が切れました。つなぎ直しています…</Text>}
    </Center>
  );
}

// ---------- 対局 ----------
function OnlineMatch({ online }) {
  const { view: state, me } = online;

  // メニューの「降参する」「タイトルに戻る」
  // 画面を閉じると useOnline の片付けで leave が送られ、対局中ならサーバーが降参として扱う
  function resign() {
    confirmDialog('降参しますか？', 'あなたの負けになり、タイトルに戻ります', '降参する', () => router.back());
  }
  function toTitle() {
    if (state.over) { router.back(); return; }
    resign();
  }

  return (
    <MatchView
      state={state}
      me={me}
      names={online.names}
      input={online.input}
      events={online.events}
      clockOffset={online.offset}
      busy={online.pending}
      waitingText={`${online.names[1 - me]}の番です`}
      notice={<NetNotice online={online} />}
      onTitle={toTitle}
      onResign={resign}
      resultExtra={<Rematch online={online} />}
    />
  );
}

// 通信の様子（自分の接続が切れた／相手の接続が切れた）
// 相手の残り秒数を数えるため、この部品だけ 0.25秒ごとに描き直す
function NetNotice({ online }) {
  const { view: state, me, room } = online;
  const opp = room.players[1 - me];
  const oppGone = !state.over && opp && !opp.connected && opp.discAt;
  const now = useNow(online.offset, !!oppGone);
  let text = null;
  if (!state.over && !online.netOk) text = '接続が切れました。つなぎ直しています…';
  else if (oppGone) {
    const left = Math.max(0, Math.ceil((opp.discAt + room.disconnectLimitMs - now) / 1000));
    text = `相手の接続が切れました。再接続を待っています（あと${left}秒で相手の負け）`;
  }
  if (!text) return null;
  return <Text style={styles.notice}>{text}</Text>;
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
  title: { color: colors.accent, fontSize: 28, fontWeight: 'bold', marginBottom: 12 },
  h: { color: colors.text, fontSize: 20, fontWeight: 'bold' },
  sub: { color: colors.muted, fontSize: 14 },
  form: { width: 260, gap: 4 },
  label: { color: colors.muted, fontSize: 13 },
  input: {
    color: colors.text, backgroundColor: colors.panel, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 17,
  },
  codeInput: { letterSpacing: 6, textAlign: 'center' },
  buttons: { width: 260, gap: 10 },
  or: { color: colors.muted, marginVertical: 8 },
  warn: { color: '#ff6b5b', fontSize: 14, minHeight: 20, textAlign: 'center' },
  roomCode: { color: colors.accent, fontSize: 48, fontWeight: 'bold', letterSpacing: 8, marginVertical: 8 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  notice: { color: '#ff8a80', fontSize: 12, textAlign: 'center' },
});
