// タイトル画面
import { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { loadPlayDeck } from '../src/storage';
import { hasUnreadNews, hasNewsDot, APP_VERSION } from '../src/news';
import SoundButton from '../src/SoundButton';
import Button from '../src/Button';
import { colors } from '../src/colors';

export default function Title() {
  const [deckName, setDeckName] = useState('');
  const [newsDot, setNewsDot] = useState(false);   // お知らせボタンの赤い点

  // この画面が表示されるたびに（ほかの画面から戻ってきたときも）、表示を読み直す
  // useEffect は「最初の1回」だけなので、ここでは useFocusEffect を使う
  useFocusEffect(
    useCallback(() => {
      loadPlayDeck().then(deck => setDeckName(deck.name));
      hasNewsDot().then(setNewsDot);
      // アップデート後の最初の1回だけ、お知らせを出す（見たら既読になるので、次からは出ない）
      hasUnreadNews().then(unread => { if (unread) router.push('/news?popup=1'); });
    }, [])
  );

  return (
    <SafeAreaView style={styles.screen}>
      {/* 右上の小さなボタン */}
      <View style={styles.corner}>
        <SoundButton />
        <Button label="ルール" small onPress={() => router.push('/rules')} />
        <View>
          <Button label="お知らせ" small onPress={() => router.push('/news')} />
          {newsDot && <View style={styles.dot} />}
        </View>
      </View>

      <View style={styles.center}>
        <Text style={styles.title}>Shogi King</Text>
        <Text style={styles.sub}>将棋 × カードバトル</Text>

        <View style={styles.buttons}>
          {/* router.push(行き先) で、新しい画面を上に重ねる。? の後ろは画面に渡す情報 */}
          <Button label="CPUと対戦（先攻）" onPress={() => router.push('/game?first=0')} />
          <Button label="CPUと対戦（後攻）" onPress={() => router.push('/game?first=1')} />
          <Button label="オンライン対戦" onPress={() => router.push('/online')} />
          <Button label="Myデッキ" sub onPress={() => router.push('/deck')} />
        </View>
        <Text style={styles.note}>使用デッキ：{deckName}</Text>
        <Text style={styles.ver}>v{APP_VERSION}</Text>

        {/* __DEV__ … 開発中（npx expo start で動かしているとき）だけ true。ストアに出すアプリでは false */}
        {__DEV__ && (
          <View style={styles.dev}>
            <Button label="演出の確認（開発用）" small sub onPress={() => router.push('/fx-test')} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  corner: {
    flexDirection: 'row',
    justifyContent: 'flex-end', // 右寄せ
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 60,
  },
  title: {
    color: colors.accent,
    fontSize: 42,
    fontWeight: 'bold',
  },
  sub: {
    color: colors.muted,
    fontSize: 15,
    marginBottom: 24,
  },
  buttons: {
    width: 260,
    gap: 12,
  },
  ver: {
    color: colors.muted,
    fontSize: 11,
    opacity: 0.6,
  },
  dot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#e5483b',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  dev: {
    marginTop: 24,
  },
  note: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 16,
  },
});
