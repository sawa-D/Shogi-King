// すべての画面の「外枠」
// Expo Router では、app フォルダのファイル1つが画面1つになる
//   app/index.js  → タイトル画面（最初に開く）
//   app/game.js   → 対局画面
//   app/rules.js  → ルール画面
//   app/deck.js   → Myデッキ画面
//   app/online.js → ルームコードで対戦する画面
//   app/random.js → ランダムマッチの画面
//   app/ranking.js → ランキング
//   app/news.js   → お知らせ
//   app/fx-test.js → 演出の確認画面（開発用）
// Stack … 画面を「積み重ねる」切り替え方。新しい画面が上に重なり、戻ると下の画面が見える
import { useState, useEffect } from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/colors';
import { initSound } from '../src/sound';
import { initNews } from '../src/news';

export default function Layout() {
  // アプリの起動時に1回だけ、音とお知らせの準備をする（保存してある ON / OFF なども読み込む）
  // 準備が終わるまでは、背景色だけの画面を出しておく
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Promise.all … 2つを同時に進めて、両方終わるのを待つ。finally … 失敗しても画面は出す
    Promise.all([initSound(), initNews()]).finally(() => setReady(true));
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    // Web のパソコンの広い画面では、スマホくらいの幅にして真ん中に置く（スマホではそのまま）
    <View style={styles.outer}>
      <View style={styles.inner}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,                          // 上の見出しバーは、ふつうは出さない
          contentStyle: { backgroundColor: colors.bg },
          headerStyle: { backgroundColor: colors.panel },
          headerTintColor: colors.text,
        }}
      >
        {/* 対局画面は、指で右にスワイプして戻れないようにする（うっかり対局を抜けないため） */}
        <Stack.Screen name="game" options={{ gestureEnabled: false }} />
        {/* Myデッキも、保存し忘れを防ぐため、スワイプでは戻れないようにする */}
        <Stack.Screen name="deck" options={{ gestureEnabled: false }} />
        {/* オンライン対戦も、うっかり抜けて降参にならないよう、スワイプでは戻れないようにする */}
        <Stack.Screen name="online" options={{ gestureEnabled: false }} />
        <Stack.Screen name="random" options={{ gestureEnabled: false }} />
        <Stack.Screen name="ranking" options={{ headerShown: true, title: 'ランキング', headerBackTitle: '戻る' }} />
        {/* お知らせは、下からせり上がる「モーダル」で出す（下に引っぱっても閉じられる） */}
        <Stack.Screen name="news" options={{ presentation: 'modal', contentStyle: { backgroundColor: colors.panel } }} />
        {/* ルール画面だけ、見出しバー（戻るボタン付き）を出す */}
        <Stack.Screen name="rules" options={{ headerShown: true, title: 'ルール', headerBackTitle: '戻る' }} />
      </Stack>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 520 : undefined },
});
