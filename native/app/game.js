// 対局画面（CPU 戦）
// タイトル画面から /game?first=0（先攻）や /game?first=1（後攻）で開かれる
// 画面の中身は MatchView（オンライン対戦と共通）。ここでは CPU 戦だけの部分を書く
import { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import MatchView from '../src/MatchView';
import Button from '../src/Button';
import SoundButton from '../src/SoundButton';
import { useGame } from '../src/useGame';
import { loadPlayDeck } from '../src/storage';
import { playBgm, stopBgm } from '../src/sound';
import { confirmDialog } from '../src/confirm';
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
  const { state } = game;

  // 対局画面が出たら BGM を流し、画面を閉じたら止める
  useEffect(() => {
    playBgm('bgmGame');
    return () => stopBgm();   // 片付け：この画面がなくなるときに呼ばれる
  }, []);

  // 「メニュー」：対局中なら本当にやめるか確認してから、タイトルに戻る
  function quit() {
    if (state.over) { router.back(); return; }
    confirmDialog('対局をやめますか？', 'タイトルに戻ります', 'やめる', () => router.back());
  }

  return (
    <MatchView
      state={state}
      me={game.me}
      names={game.names}
      input={game.input}
      events={game.events}
      topRight={<>
        <SoundButton />
        <Button label="メニュー" small sub onPress={quit} />
      </>}
      overPanel={
        <View style={styles.overButtons}>
          <Button label="もう一度" onPress={game.restart} />
          <Button label="タイトルへ" sub onPress={() => router.back()} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  overButtons: { flexDirection: 'row', gap: 12 },
});
