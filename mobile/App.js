/* =====================================================================
   Shogi King アプリ版（Expo）
   - ゲーム本体（GitHub Pages で公開している Web 版）を、アプリの中の WebView で表示する
   - ゲームの中身は Web 版と同じ。ここではアプリとしての「枠」だけを担当する
     （画面上下の余白、読み込み中・通信エラーの画面、アプリが裏に回ったときの処理）
   ===================================================================== */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

// 表示するゲームのURL（本番の GitHub Pages）
const GAME_URL = 'https://sawa-d.github.io/Shogi-King/?app=1';
// アプリの中で開いてよいサイト（これ以外のリンクは Safari で開く）
const ALLOWED_HOSTS = ['sawa-d.github.io', 'shogi-king-server.sawa-d.workers.dev'];

const BG = '#1d1410';      // ゲームの背景色と同じ
const ACCENT = '#e9b949';

export default function App() {
  const webRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // アプリが裏に回った／戻ったことをゲームに知らせる（BGMの一時停止・オンライン対戦の再接続）
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      webRef.current?.injectJavaScript(`window.SK_onAppState && window.SK_onAppState(${active}); true;`);
    });
    return () => sub.remove();
  }, []);

  const retry = useCallback(() => { setFailed(false); setReloadKey((k) => k + 1); }, []);

  // ゲームのサイト以外へのリンクは、アプリの中ではなく Safari で開く
  const onShouldStart = useCallback((req) => {
    try {
      const host = new URL(req.url).host;
      if (req.url.startsWith('about:') || ALLOWED_HOSTS.includes(host)) return true;
    } catch (e) { return true; }
    Linking.openURL(req.url);
    return false;
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {failed ? (
          <View style={styles.center}>
            <Text style={styles.title}>つながりませんでした</Text>
            <Text style={styles.text}>インターネットに接続できるか確かめて、もう一度お試しください。</Text>
            <Pressable style={styles.button} onPress={retry} accessibilityRole="button">
              <Text style={styles.buttonText}>再読み込み</Text>
            </Pressable>
          </View>
        ) : (
          <WebView
            key={reloadKey}
            ref={webRef}
            source={{ uri: GAME_URL }}
            style={styles.web}
            containerStyle={styles.web}
            // 音：タップしなくてもBGMを鳴らせる・全画面にならずにその場で再生
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            // 画面の動き：引っぱったときのバウンドや、横スワイプでの「戻る」をなくす
            bounces={false}
            overScrollMode="never"
            allowsBackForwardNavigationGestures={false}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            setSupportMultipleWindows={false}
            textZoom={100}
            // データの保存（Myデッキなど）はアプリの中に残す
            domStorageEnabled
            cacheEnabled
            onShouldStartLoadWithRequest={onShouldStart}
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.center]}>
                <Text style={styles.logo}>Shogi King</Text>
                <ActivityIndicator color={ACCENT} />
              </View>
            )}
            onError={() => setFailed(true)}
            onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setFailed(true); }}
            // 長いあいだ裏にいて WebView が止められたときは、読み込み直す
            onContentProcessDidTerminate={() => webRef.current?.reload()}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  web: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: BG, gap: 16 },
  logo: { color: ACCENT, fontSize: 32, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#f5e9d6', fontSize: 20, fontWeight: '700' },
  text: { color: '#b9a48a', fontSize: 14, textAlign: 'center', lineHeight: 22 },
  button: { backgroundColor: ACCENT, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 10 },
  buttonText: { color: '#2a1a08', fontSize: 16, fontWeight: '700' },
});
