// 盤面を表示する部品（コンポーネント）
// 受け取るもの（props）
//   state        … 対局の状態
//   sel          … 選んでいる駒やカード（行けるマスを色付けする）
//   reapTargets  … 死神が破壊できるマス
//   onCellPress  … マスがタップされたときに呼ぶ関数
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { ROWS, COLS, pieceLabel } from './game';
import { colors } from './colors';

export default function Board({ state, sel, reapTargets, onCellPress }) {
  // 画面の幅に合わせて、1マスの大きさを決める（最大 64）
  const { width } = useWindowDimensions();
  const size = Math.min(Math.floor((width - 32) / COLS), 64);

  // マス (r,c) をどう目立たせるか
  function markOf(r, c) {
    if (reapTargets.some(t => t.r === r && t.c === c)) return 'reap';
    if (!sel) return null;
    if (sel.type === 'piece' && sel.r === r && sel.c === c) return 'selected';
    if (sel.picks && sel.picks.some(t => t.r === r && t.c === c)) return 'selected';  // 突風で1つ目に選んだ駒
    const t = sel.targets.find(t => t.r === r && t.c === c);
    if (!t) return null;
    if (t.launch) return 'launch';
    const piece = state.board[r][c];
    if (!piece) return 'move';
    return piece.owner === 0 ? 'pick' : 'capture';   // 自分の駒が対象（撤退・龍化）なら青
  }

  // 直前に動いた駒の「移動元」と「移動先」（まだ誰も動いていないときは null）
  const last = state.last;
  const isLastCell = (r, c) => !!last && ((last.fr === r && last.fc === c) || (last.tr === r && last.tc === c));

  return (
    <View style={styles.board}>
      {state.board.map((row, r) => (
        // 1行分（横に並べる）
        <View key={r} style={styles.row}>
          {row.map((piece, c) => (
            <Cell
              key={c}
              r={r}
              piece={piece}
              size={size}
              mark={markOf(r, c)}
              isLast={isLastCell(r, c)}
              onPress={() => onCellPress(r, c)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

// 目立たせ方ごとの色
const markColors = {
  selected: 'rgba(233,185,73,0.85)',  // 選んでいる駒：金色
  move: 'rgba(90,200,120,0.55)',      // 行けるマス：緑
  capture: 'rgba(217,83,79,0.75)',    // 相手の駒を取れる・対象にできる：赤
  pick: 'rgba(80,150,230,0.75)',      // 自分の駒を対象にできる：青
  launch: 'rgba(240,150,50,0.8)',     // 砲兵の撃ち出し先：オレンジ
  reap: 'rgba(160,60,200,0.75)',      // 死神が破壊できる：紫
};

// 1マス分の部品
function Cell({ r, piece, size, mark, isLast, onPress }) {
  // 一番下の行＝自分の陣、一番上の行＝相手の陣
  const isMyJin = r === ROWS - 1;
  const isEnemyJin = r === 0;
  const bg = isMyJin ? colors.jinMine : isEnemyJin ? colors.jinEnemy : colors.board;

  return (
    <Pressable onPress={onPress} style={[styles.cell, { width: size, height: size, backgroundColor: bg }]}>
      {/* 目立たせる色を、マスの上に重ねる */}
      {mark && <View style={[styles.overlay, { backgroundColor: markColors[mark] }]} />}
      {isLast && !mark && <View style={styles.lastMark} />}
      {piece ? (
        <Piece piece={piece} size={size} />
      ) : (isMyJin || isEnemyJin) ? (
        <Text style={[styles.jinText, { fontSize: size * 0.38 }]}>陣</Text>
      ) : null}
    </Pressable>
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
  overlay: {
    ...StyleSheet.absoluteFillObject, // マス全体に重ねる
  },
  lastMark: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.18)',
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
