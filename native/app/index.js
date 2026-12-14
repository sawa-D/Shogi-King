// タイトル画面
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Button from '../src/Button';
import { colors } from '../src/colors';

export default function Title() {
  return (
    <SafeAreaView style={styles.screen}>
      {/* 右上の小さなボタン */}
      <View style={styles.corner}>
        <Button label="ルール" small onPress={() => router.push('/rules')} />
      </View>

      <View style={styles.center}>
        <Text style={styles.title}>Shogi King</Text>
        <Text style={styles.sub}>将棋 × カードバトル</Text>

        <View style={styles.buttons}>
          {/* router.push(行き先) で、新しい画面を上に重ねる。? の後ろは画面に渡す情報 */}
          <Button label="CPUと対戦（先攻）" onPress={() => router.push('/game?first=0')} />
          <Button label="CPUと対戦（後攻）" onPress={() => router.push('/game?first=1')} />
        </View>
        <Text style={styles.note}>Myデッキ・オンライン対戦は、これから作ります</Text>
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
    alignItems: 'flex-end', // 右寄せ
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
  note: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 16,
  },
});
