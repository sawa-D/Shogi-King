// ルール画面
// カードの説明は config.js（CARDS）から作るので、カードを変えるとここも自動で変わる
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { CARDS, CONFIG, ROWS, COLS } from '../src/game';
import { colors, MINCHO } from '../src/colors';
import { TextLink, PRIVACY_URL, SUPPORT_URL, CONTACT_MAIL } from '../src/links';
import { APP_VERSION } from '../src/news';

const pieceCards = Object.values(CARDS).filter(d => d.kind === 'piece' && !d.token);
const commandCards = Object.values(CARDS).filter(d => d.kind === 'cmd');
const limitedNames = Object.keys(CONFIG.LIMITS).map(k => CARDS[k].name).join('・');

// 見出しと、その下の項目を表示する部品
function Section({ title, items }) {
  return (
    <View style={styles.section}>
      <Text style={styles.h}>{title}</Text>
      {items.map((item, i) => (
        <Text key={i} style={styles.li}>・{item}</Text>
      ))}
    </View>
  );
}

// カード1種類分の説明
const cardLine = d => `${d.name}（${d.cost}マナ）${d.desc}`;

export default function Rules() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Section title="盤面" items={[
        `${COLS}×${ROWS}。いちばん手前の行が自分の「陣」`,
        'お互いの王は自分の陣の真ん中からスタート',
        '陣にもほかのマスと同じように入れる',
      ]} />
      <Section title="手番" items={[
        '①カードを1枚引く',
        '②マナの範囲で、手札の駒を自分の陣の空いているマスに置く＝「援軍」（何枚でも）',
        '③駒を必ず1つ動かす（援軍で出した駒もすぐ動かせる）。動かすと自動でターン終了',
        '指令カードはマナが足りる限り何枚でも使える',
        '援軍・指令は駒を動かす前だけ',
        '動かせる駒が1つもないときだけ、パスしてターンを終えられる',
        '相手の駒が自分の陣にいると、そのマスには援軍を出せない',
      ]} />
      <Section title="持ち時間" items={[
        `1ターン${CONFIG.TURN_SEC}秒は自由に使える`,
        `それを過ぎると、各自の持ち時間（全体で${CONFIG.BANK_SEC / 60}分）から減っていく`,
        '持ち時間が0になったら負け',
      ]} />
      <Section title="マナ" items={['先攻1・後攻2から始まり、毎ターン+1（最大3）']} />
      <Section title="激化" items={[
        '王以外の駒が相手の陣に入ったまま、次の自分のターンを迎えると「激化」',
        `激化するとマナの上限が${CONFIG.MANA_MAX_GEKIKA}になる。一度激化したら元に戻らない`,
        '【激化中】のカードは自分が激化しているときだけ、【相手が激化中】のカードは相手が激化しているときだけ使える',
      ]} />
      <Section title="駒を倒す" items={['動いた先の相手の駒を倒せる。倒した駒は自分の手札に加わる', '成りはなし']} />
      <Section title="ランダムマッチ・ランキング" items={[
        'ランダムマッチの勝ち負けで、レートが上がり下がりする（はじめは1500）',
        '相手が見つからないときは、CPU が対戦相手になることがある（そのときのレートの増減は小さめ）',
        '5戦以上していて、最近30日間に対戦した人がランキングに載る',
        'ルームコードの対戦とCPU戦は、レートに関係しない',
      ]} />
      <Section title="勝利条件" items={['相手の王を取ったら勝ち', '山札が切れても負けにならず、引けないだけ']} />
      <Section title="デッキ" items={[
        `${CONFIG.DECK_SIZE}枚ちょうど`,
        `同じカードは${CONFIG.MAX_COPIES}枚まで（${limitedNames}は1枚、歩兵は上限なし）`,
      ]} />
      <Section title="駒カード" items={pieceCards.map(cardLine)} />
      <Section title="指令カード" items={commandCards.map(cardLine)} />

      {/* このアプリについて：プライバシーポリシー・サポート・問い合わせ先（App Store の決まりで、アプリの中にも必要） */}
      <View style={styles.section}>
        <Text style={styles.h}>このアプリについて</Text>
        <Text style={styles.li}>・<TextLink url={PRIVACY_URL}>プライバシーポリシー</TextLink></Text>
        <Text style={styles.li}>・<TextLink url={SUPPORT_URL}>サポート・お問い合わせ</TextLink>（迷惑なニックネームの通報もこちら）</Text>
        <Text style={styles.li}>・メール：<TextLink url={`mailto:${CONTACT_MAIL}`}>{CONTACT_MAIL}</TextLink></Text>
        <Text style={[styles.li, styles.ver]}>Shogi King v{APP_VERSION}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
    gap: 18,
  },
  section: {
    gap: 4,
  },
  h: {
    color: colors.ink,
    fontFamily: MINCHO,
    fontSize: 18,
    letterSpacing: 1,
    marginBottom: 4,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
  },
  ver: { color: colors.muted, fontSize: 12, marginTop: 4 },
  li: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
  },
});
