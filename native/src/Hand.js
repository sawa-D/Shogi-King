// 手札を表示する部品（Web 版と同じ見た目。横にスクロールできる）
// 受け取るもの（props）
//   cards        … 手札（[{ id, key }, ...]）
//   usable       … カードが今使えるかを調べる関数（使えないカードは暗くする）
//   selectedId   … 選んでいるカードの id
//   onCardPress  … カードがタップされたときに呼ぶ関数
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { CARDS } from './game';
import { colors } from './colors';

export default function Hand({ cards, usable, selectedId, onCardPress }) {
  // 画面の高さが小さい端末（iPhone SE など）では、カードを小さくして説明文を省く（Web 版と同じ）
  const { height } = useWindowDimensions();
  const small = height < 720;

  if (!cards.length) return <View style={{ height: handHeight(small), justifyContent: 'center' }}><Text style={styles.empty}>手札がありません</Text></View>;

  return (
    // horizontal … 横にスクロールする ScrollView
    // 高さは「カードの高さ＋上下の余白」で固定する（中身に合わせる作りだと、iPhone では低く決まってカードが切れるため）
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      style={[styles.scroll, { height: handHeight(small) }]} contentContainerStyle={styles.hand}>
      {cards.map(card => {
        const d = CARDS[card.key];
        // 激化に関係するカードは、マナの色を変える（赤＝自分が激化中だけ、緑＝相手が激化中だけ）
        const costColor = d.requires === 'self' ? '#c8241b' : d.requires === 'opp' ? '#2e8b57' : '#2f7fc1';
        const tag = (d.kind === 'piece' ? '駒' : '指令') + (d.requires === 'self' ? '・激化中' : d.requires === 'opp' ? '・相手激化中' : '');
        return (
          <Pressable
            key={card.id}  // 並びが変わっても React が同じカードだと分かるように、id を key にする
            onPress={() => onCardPress(card.id)}
            style={[
              styles.card,
              small && styles.cardSmall,
              d.kind === 'cmd' ? styles.cmdCard : styles.pieceCard,
              !usable(card) && styles.disabled,
              card.id === selectedId && styles.selected,
            ]}
          >
            <View style={[styles.cost, { backgroundColor: costColor }]}>
              <Text style={styles.costText}>{d.cost}</Text>
            </View>
            <Text style={styles.kanji}>{d.short}</Text>
            <Text style={styles.name}>{d.name}</Text>
            <Text style={styles.tag}>{tag}</Text>
            {!small && <Text style={styles.desc} numberOfLines={3}>{d.desc}</Text>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// 手札の欄の高さ（MatchView でも、盤面の大きさを決めるのに使う）
const CARD_H = 118, CARD_H_SMALL = 88, PAD_TOP = 10, PAD_BOTTOM = 6;
export const handHeight = small => (small ? CARD_H_SMALL : CARD_H) + PAD_TOP + PAD_BOTTOM;

const styles = StyleSheet.create({
  scroll: {
    width: '100%',
    flexGrow: 0,   // ScrollView は放っておくと縦に広がろうとするので、中身の高さだけにする
    flexShrink: 0, // 画面がきゅうくつでも、手札の欄は縮ませない
  },
  hand: {
    gap: 6,
    paddingTop: PAD_TOP,       // 選んだカードが少し上に持ち上がるぶんの余白
    paddingBottom: PAD_BOTTOM,
    paddingHorizontal: 2,
  },
  card: {
    width: 86,
    height: CARD_H,
    borderRadius: 9,
    padding: 6,
    gap: 3,
    borderWidth: 2,
    overflow: 'hidden',
  },
  cardSmall: {
    width: 78,
    height: CARD_H_SMALL,
  },
  pieceCard: {
    backgroundColor: '#4a3220',   // 駒カード：茶色
    borderColor: '#5a4030',
  },
  cmdCard: {
    backgroundColor: '#24344d',   // 指令カード：紺色
    borderColor: '#3d5577',
  },
  disabled: {
    opacity: 0.45,
  },
  selected: {
    borderColor: colors.accent,
    transform: [{ translateY: -6 }], // 少し持ち上げる
  },
  cost: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 22,
    height: 22,
    borderBottomLeftRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  costText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  kanji: { color: colors.text, fontSize: 26, fontWeight: 'bold', lineHeight: 30, marginTop: 2 },
  name: { color: colors.text, fontSize: 12, fontWeight: 'bold' },
  tag: { color: colors.muted, fontSize: 9 },
  desc: { color: '#d6c6b0', fontSize: 10, lineHeight: 13 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 20 },
});
