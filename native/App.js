// アプリの入り口（一番外側の画面）
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Board from './src/Board';
import { newGame, CARDS } from './src/game';
import { colors } from './src/colors';

export default function App() {
  // state … 対局の状態。setState で新しい状態を入れると、画面が自動で描き直される
  const [state, setState] = useState(() => newGame());
  const me = state.players[0];

  return (
    <SafeAreaProvider>
      {/* SafeAreaView … iPhone の上のノッチや下のバーに重ならないようにする */}
      <SafeAreaView style={styles.screen}>
        <StatusBar style="light" />
        <Text style={styles.title}>Shogi King</Text>

        <Board state={state} />

        <Text style={styles.info}>
          マナ {me.mana}/{me.maxMana}　山札 {me.deck.length}枚
        </Text>
        <Text style={styles.info}>
          手札：{me.hand.map(card => CARDS[card.key].name).join('、')}
        </Text>

        <Pressable style={styles.button} onPress={() => setState(newGame())}>
          <Text style={styles.buttonText}>新しい対局</Text>
        </Pressable>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  title: {
    color: colors.accent,
    fontSize: 28,
    fontWeight: 'bold',
  },
  info: {
    color: colors.text,
    fontSize: 15,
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
