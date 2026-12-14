// アプリの入り口（一番外側の画面）
// 対局の進め方は useGame にまとめてあるので、ここは「何をどこに並べるか」だけを書く
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Board from './src/Board';
import Hand from './src/Hand';
import Log from './src/Log';
import { useGame, ME, CPU } from './src/useGame';
import { colors } from './src/colors';

export default function App() {
  const game = useGame();
  const { state, sel, message, myTurn } = game;
  const me = state.players[ME];
  const cpu = state.players[CPU];

  // 上に出す一言
  let status;
  if (state.over) status = state.winner === ME ? 'あなたの勝ち！' : 'あなたの負け…';
  else if (myTurn) status = state.phase === 'reap' ? '死神：破壊する駒を選んでください' : 'あなたの番';
  else status = 'CPU が考え中…';

  return (
    <SafeAreaProvider>
      {/* SafeAreaView … iPhone の上のノッチや下のバーに重ならないようにする */}
      <SafeAreaView style={styles.screen}>
        <StatusBar style="light" />

        {/* 相手（CPU）の情報 */}
        <PlayerBar label="CPU" player={cpu} />

        <Text style={[styles.status, state.over && styles.statusOver]}>{status}</Text>

        <Log lines={game.log} />

        <Board state={state} sel={sel} reapTargets={game.reapTargets} onCellPress={game.onCellPress} />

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
        {state.over && <Button label="もう一度" onPress={game.restart} />}
      </SafeAreaView>
    </SafeAreaProvider>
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

// 共通のボタン
function Button({ label, onPress }) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: 10,
    padding: 12,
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
  button: {
    backgroundColor: colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  buttonText: {
    color: colors.pieceText,
    fontWeight: 'bold',
    fontSize: 16,
  },
});
