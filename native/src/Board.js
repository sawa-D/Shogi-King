// 盤面を表示する部品（コンポーネント）
// 受け取るもの（props）：state … エンジンが作った対局の状態
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { ROWS, COLS, pieceLabel } from './game';
import { colors } from './colors';

export default function Board({ state }) {
  // 画面の幅に合わせて、1マスの大きさを決める（最大 64）
  const { width } = useWindowDimensions();
  const cell = Math.min(Math.floor((width - 32) / COLS), 64);

  return (
    <View style={styles.board}>
      {state.board.map((row, r) => (
        // 1行分（横に並べる）
        <View key={r} style={styles.row}>
          {row.map((piece, c) => (
            <Cell key={c} r={r} piece={piece} size={cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

// 1マス分の部品
function Cell({ r, piece, size }) {
  // 一番下の行＝自分の陣、一番上の行＝相手の陣
  const isMyJin = r === ROWS - 1;
  const isEnemyJin = r === 0;
  const bg = isMyJin ? colors.jinMine : isEnemyJin ? colors.jinEnemy : colors.board;

  return (
    <View style={[styles.cell, { width: size, height: size, backgroundColor: bg }]}>
      {piece ? (
        <Piece piece={piece} size={size} />
      ) : (isMyJin || isEnemyJin) ? (
        <Text style={[styles.jinText, { fontSize: size * 0.38 }]}>陣</Text>
      ) : null}
    </View>
  );
}

// 駒の部品（相手の駒は180度回して表示）
function Piece({ piece, size }) {
  const enemy = piece.owner === 1;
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
      <Text style={[styles.pieceText, { fontSize: size * 0.42 }, piece.type === 'ryu' && styles.promoted]}>
        {pieceLabel(piece)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: colors.line, // 枠線の色（マスのすきまから見える）
    padding: 2,
    gap: 2,
    borderRadius: 6,
  },
  row: {
    flexDirection: 'row', // 横に並べる（React Native のふつうは縦並び）
    gap: 2,
  },
  cell: {
    alignItems: 'center',     // 横方向の中央
    justifyContent: 'center', // 縦方向の中央
  },
  jinText: {
    color: 'rgba(255,255,255,0.13)',
  },
  piece: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  pieceText: {
    color: colors.pieceText,
    fontWeight: 'bold',
  },
  promoted: {
    color: colors.red,
  },
});
