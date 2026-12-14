// 対局画面（CPU 戦）
// タイトル画面から /game?first=0（先攻）や /game?first=1（後攻）で開かれる
import { useState, useEffect } from 'react';
import { View, Text, Alert, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import Board from '../src/Board';
import Hand from '../src/Hand';
import Log from '../src/Log';
import Button from '../src/Button';
import { useGame, ME, CPU } from '../src/useGame';
import { loadPlayDeck } from '../src/storage';
import SoundButton from '../src/SoundButton';
import { playBgm, stopBgm } from '../src/sound';
import { colors } from '../src/colors';

export default function Game() {
  // URL の ? の後ろ（first=1 など）を受け取る。文字で届くので数に直す
  const params = useLocalSearchParams();
  const first = params.first === '1' ? 1 : 0;

  // 使うデッキを読み込む。読み込みが終わるまでは対局を始めない
  const [deck, setDeck] = useState(null);
  useEffect(() => {
    loadPlayDeck().then(d => setDeck(d.cards));
  }, []);

  if (!deck) return <SafeAreaView style={styles.screen} />;   // 読み込み中（一瞬なので何も出さない）
  return <Match first={first} deck={deck} />;
}

// 対局の中身（デッキが決まってから表示する）
// フックは「毎回同じ順番で呼ぶ」決まりがあるので、読み込み中かどうかで分ける部分は、別の部品にしている
function Match({ first, deck }) {
  const game = useGame(first, deck);

  // 対局画面が出たら BGM を流し、画面を閉じたら止める
  useEffect(() => {
    playBgm('bgmGame');
    return () => stopBgm();   // 片付け：この画面がなくなるときに呼ばれる
  }, []);
  const { state, sel, message, myTurn } = game;
  const me = state.players[ME];
  const cpu = state.players[CPU];

  // 上に出す一言
  let status;
  if (state.over) status = state.winner === ME ? 'あなたの勝ち！' : 'あなたの負け…';
  else if (myTurn) status = state.phase === 'reap' ? '死神：破壊する駒を選んでください' : 'あなたの番';
  else status = 'CPU が考え中…';

  // 「メニュー」：対局中なら本当にやめるか確認してから、タイトルに戻る
  function quit() {
    if (state.over) { router.back(); return; }
    if (Platform.OS === 'web') {           // Web で試すとき用（Alert は Web では出ないため）
      if (window.confirm('対局をやめてタイトルに戻りますか？')) router.back();
      return;
    }
    Alert.alert('対局をやめますか？', 'タイトルに戻ります', [
      { text: '続ける', style: 'cancel' },
      { text: 'やめる', style: 'destructive', onPress: () => router.back() },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* 相手（CPU）の情報と、メニューボタン */}
      <View style={styles.top}>
        <View style={styles.topBar}><PlayerBar label="CPU" player={cpu} /></View>
        <SoundButton />
        <Button label="メニュー" small sub onPress={quit} />
      </View>

      <Text style={[styles.status, state.over && styles.statusOver]}>{status}</Text>

      <Log lines={game.log} first={first} />

      <Board
        state={state}
        sel={sel}
        reapTargets={game.reapTargets}
        onCellPress={game.onCellPress}
        fx={game.fx}
        onFxDone={game.removeFx}
        shake={game.shake}
        banner={game.banner}
        onBannerDone={game.clearBanner}
        gekika={me.gekika}
      />

      {/* 自分の情報と手札 */}
      <PlayerBar label="あなた" player={me} />
      <Hand
        cards={me.hand}
        mana={me.mana}
        selectedId={sel && sel.type === 'card' ? sel.cardId : null}
        onCardPress={game.onCardPress}
      />

      <Text style={styles.message}>{message}</Text>

      {/* 条件 && 部品 … 条件が true のときだけ表示する */}
      {sel && sel.confirm && <Button label="使う" onPress={game.confirmCommand} />}
      {game.canPass && <Button label="パス（動かせる駒がない）" onPress={game.pass} />}
      {state.over && (
        <View style={styles.overButtons}>
          <Button label="もう一度" onPress={game.restart} />
          <Button label="タイトルへ" sub onPress={() => router.back()} />
        </View>
      )}
    </SafeAreaView>
  );
}

// プレイヤー1人分の情報（マナ・手札・山札の枚数）
function PlayerBar({ label, player }) {
  const mana = '◆'.repeat(player.mana) + '◇'.repeat(Math.max(0, player.maxMana - player.mana));
  return (
    <View style={styles.bar}>
      <Text style={styles.barName}>{label}{player.gekika ? '（激化）' : ''}</Text>
      <Text style={styles.barMana}>{mana}</Text>
      <Text style={styles.barInfo}>手札 {player.hand.length}　山札 {player.deck.length}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  top: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBar: {
    flex: 1, // メニューボタン以外の幅をすべて使う
  },
  status: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: 'bold',
  },
  statusOver: {
    fontSize: 24,
  },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 左・真ん中・右に散らす
    backgroundColor: colors.panel,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  barName: { color: colors.text, fontWeight: 'bold' },
  barMana: { color: colors.accent, fontSize: 16, letterSpacing: 2 },
  barInfo: { color: colors.muted, fontSize: 12 },
  message: {
    color: colors.text,
    fontSize: 14,
    minHeight: 40,
    textAlign: 'center',
  },
  overButtons: {
    flexDirection: 'row',
    gap: 12,
  },
});
