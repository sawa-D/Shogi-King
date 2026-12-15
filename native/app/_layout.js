// すべての画面の「外枠」
// Expo Router では、app フォルダのファイル1つが画面1つになる
//   app/index.js  → タイトル画面（最初に開く）
//   app/game.js   → 対局画面
//   app/rules.js  → ルール画面
//   app/deck.js   → Myデッキ画面
//   app/online.js → ルームマッチ（ルームコードで友だちと対戦する画面）
//   app/random.js → ランダムマッチの画面
//   app/ranking.js → ランキング
//   app/news.js   → お知らせ
//   app/fx-test.js → 演出の確認画面（開発用）
// Stack … 画面を「積み重ねる」切り替え方。新しい画面が上に重なり、戻ると下の画面が見える
import { useState, useEffect } from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Font from 'expo-font';
import { colors, MINCHO } from '../src/colors';
import { initSound } from '../src/sound';
import { initNews } from '../src/news';

export default function Layout() {
  // アプリの起動時に1回だけ、音とお知らせの準備をする（保存してある ON / OFF なども読み込む）
  // 準備が終わるまでは、背景色だけの画面を出しておく
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Promise.all … 2つを同時に進めて、両方終わるのを待つ。finally … 失敗しても画面は出す
    //   明朝体のフォント（見出し・駒の文字用）もここで読み込む
    Promise.all([initSound(), initNews(), Font.loadAsync({ [MINCHO]: require('../assets/fonts/mincho.ttf') })])
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    // Web のパソコンの広い画面では、スマホくらいの幅にして真ん中に置く（スマホではそのまま）
    // Web では、画面の上下に余白をとる（下の styles.outer を参照）。その内側に SafeAreaProvider を
    // もう1つ置くと、内側の画面は「端からの余白は 0」として扱うので、余白が二重にならない
    <View style={styles.outer}>
      <SafeAreaProvider style={styles.inner}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,                          // 上の見出しバーは、ふつうは出さない
          contentStyle: { backgroundColor: colors.bg },
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: MINCHO, fontSize: 20 },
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
        <Stack.Screen name="news" options={{ presentation: 'modal', contentStyle: { backgroundColor: colors.bg } }} />
        {/* ルール画面だけ、見出しバー（戻るボタン付き）を出す */}
        <Stack.Screen name="rules" options={{ headerShown: true, title: 'ルール', headerBackTitle: '戻る' }} />
      </Stack>
      </SafeAreaProvider>
    </View>
  );
}

// Web の画面の上下の余白
//   iPhone のホーム画面から開いたときは、時計や電池の帯（env(safe-area-inset-top)）の下から始める。
//   ふつうの Safari でも、いちばん上はタップしにくいので、最低 24px ＋ 12px あける（前の Web 版と同じ）
const webPadding = Platform.OS === 'web'
  ? { paddingTop: 'calc(max(env(safe-area-inset-top), 24px) + 12px)', paddingBottom: 'env(safe-area-inset-bottom)' }
  : {};

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', ...webPadding },
  inner: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 520 : undefined },
});
