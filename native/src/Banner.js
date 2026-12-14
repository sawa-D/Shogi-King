// 盤面の中央に一瞬出る文字（「YOUR TURN」「激化！」）
// 受け取るもの（props）
//   banner … { id, text, kind }（kind は 'turn' か 'gekika'）
//   onDone … 消え終わったら呼ぶ関数
import { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

export default function Banner({ banner, onDone }) {
  const v = useRef(new Animated.Value(0)).current;
  const gekika = banner.kind === 'gekika';

  useEffect(() => {
    // 出てくる → しばらく止まる → 消える、を順番に（sequence）
    Animated.sequence([
      Animated.spring(v, { toValue: 1, friction: 6, useNativeDriver: false }),   // バネのように「ポン」と出る
      Animated.delay(gekika ? 700 : 450),
      Animated.timing(v, { toValue: 2, duration: 250, useNativeDriver: false }),
    ]).start(() => onDone());   // start(関数) … 全部終わったら呼ばれる
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.box,
        gekika && styles.gekikaBox,
        {
          opacity: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0.6, 1, 1.15] }) }],
        },
      ]}
    >
      <Text style={[styles.text, gekika && styles.gekikaText]}>{banner.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: 'rgba(20,12,8,0.95)',
    borderWidth: 2,
    borderColor: colors.accent,
  },
  gekikaBox: {
    backgroundColor: 'rgba(120,14,10,0.97)',
    borderColor: '#ff6b5b',
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  text: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  gekikaText: {
    color: '#fff',
    fontSize: 34,
  },
});
