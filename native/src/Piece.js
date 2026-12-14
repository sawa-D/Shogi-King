// 駒の見た目（盤面と、演出の「残像」の両方で使う）
// 受け取るもの（props）
//   type    … 駒の種類（'fu' など）
//   enemy   … true なら相手の駒（180度回して、少し色を変える）
//   size    … マスの大きさ
import { View, Text, StyleSheet } from 'react-native';
import { CARDS } from './game';
import { colors } from './colors';

export const GAP = 2;   // マスとマスのすきま（盤面の枠の太さも同じ）

export function pieceLabel(type, enemy) {
  if (type === 'king') return enemy ? '玉' : '王';
  return CARDS[type].short;
}

export default function Piece({ type, enemy, size }) {
  return (
    <View
      style={[
        styles.piece,
        {
          width: size * 0.84,
          height: size * 0.88,
          backgroundColor: enemy ? colors.pieceEnemy : colors.piece,
          transform: [{ rotate: enemy ? '180deg' : '0deg' }],
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.42 }, type === 'ryu' && styles.promoted]}>
        {pieceLabel(type, enemy)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  text: {
    color: colors.pieceText,
    fontWeight: 'bold',
  },
  promoted: {
    color: colors.red,
  },
});
