// すべての画面の「外枠」
// Expo Router では、app フォルダのファイル1つが画面1つになる
//   app/index.js  → タイトル画面（最初に開く）
//   app/game.js   → 対局画面
//   app/rules.js  → ルール画面
//   app/deck.js   → Myデッキ画面
// Stack … 画面を「積み重ねる」切り替え方。新しい画面が上に重なり、戻ると下の画面が見える
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/colors';

export default function Layout() {
  return (
    <>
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
        {/* ルール画面だけ、見出しバー（戻るボタン付き）を出す */}
        <Stack.Screen name="rules" options={{ headerShown: true, title: 'ルール', headerBackTitle: '戻る' }} />
      </Stack>
    </>
  );
}
