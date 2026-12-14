// 手札を表示する部品
// 受け取るもの（props）
//   cards        … 手札（[{ id, key }, ...]）
//   mana         … 今使えるマナ（足りないカードは暗くする）
//   selectedId   … 選んでいるカードの id
//   onCardPress  … カードがタップされたときに呼ぶ関数
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CARDS } from './game';
import { colors } from './colors';

export default function Hand({ cards, mana, selectedId, onCardPress }) {
  return (
    <View style={styles.hand}>
      {cards.map(card => {
        const d = CARDS[card.key];
        return (
          <Pressable
            key={card.id}  // 並びが変わっても React が同じカードだと分かるように、id を key にする
            onPress={() => onCardPress(card.id)}
            style={[
              styles.card,
              d.kind === 'cmd' && styles.cmdCard,
              d.cost > mana && styles.tooExpensive,
              card.id === selectedId && styles.selected,
            ]}
          >
            <Text style={styles.cost}>{d.cost}</Text>
            <Text style={styles.name}>{d.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',          // 入りきらなければ次の行へ
    justifyContent: 'center',
    gap: 5,
  },
  card: {
    width: 54,
    height: 72,
    borderRadius: 6,
    backgroundColor: '#5b3d22', // 駒カード：茶色
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  cmdCard: {
    backgroundColor: '#2f3e5c', // 指令カード：紺色
  },
  tooExpensive: {
    opacity: 0.45,
  },
  selected: {
    borderColor: colors.accent,
    transform: [{ translateY: -6 }], // 少し持ち上げる
  },
  cost: {
    position: 'absolute',
    top: 3,
    left: 5,
    color: colors.accent,
    fontWeight: 'bold',
  },
  name: {
    color: colors.text,
    fontSize: 12,
    fontWeight: 'bold',
  },
});
