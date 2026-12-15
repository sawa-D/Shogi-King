// Myデッキ（デッキを組む画面）
import { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Button from '../src/Button';
import { Engine, CARDS, CONFIG } from '../src/game';
import { loadMyDeck, saveMyDeck } from '../src/storage';
import { confirmDialog } from '../src/confirm';
import { colors, MINCHO } from '../src/colors';

// デッキに入れられるカード（龍などの「トークン」は除く）
const KEYS = Object.keys(CARDS).filter(k => !CARDS[k].token);
const PIECE_KEYS = KEYS.filter(k => CARDS[k].kind === 'piece');
const CMD_KEYS = KEYS.filter(k => CARDS[k].kind === 'cmd');

// 全カードの枚数を持つ形にする（入っていないカードは 0）
const fullCards = base => Object.fromEntries(KEYS.map(k => [k, base[k] || 0]));

export default function Deck() {
  const [cards, setCards] = useState(null);   // 編集中の枚数 { fu:5, kin:1, ... }。読み込むまでは null
  const [name, setName] = useState('Myデッキ');
  const [dirty, setDirty] = useState(false);  // 保存していない変更があるか
  const [note, setNote] = useState('');       // 上に出す一言

  // 画面を開いたときに1回だけ、保存してあるデッキを読み込む
  // （[] … 「何が変わっても、もう一度は実行しない」という意味）
  useEffect(() => {
    async function load() {
      const my = await loadMyDeck();
      if (my) {
        setCards(fullCards(my.cards));
        setName(my.name);
        if (Engine.deckErrors(my.cards).length) setNote('ルールが変わったため、このデッキは今のままでは使えません。組み直して保存してください');
      } else {
        setCards(fullCards(CONFIG.DECK));
        setNote('まだ保存されていません（標準デッキから作成）');
      }
    }
    load();
  }, []);

  if (!cards) return <SafeAreaView style={styles.screen} />;   // 読み込み中は何も出さない

  const total = Engine.deckTotal(cards);
  const errors = Engine.deckErrors(cards);
  const sum = keys => keys.reduce((a, k) => a + cards[k], 0);

  // 枚数を変える（delta は +1 か -1）
  function change(k, delta) {
    const n = cards[k] + delta;
    if (n < 0 || n > Engine.cardLimit(k)) return;
    if (delta > 0 && total >= CONFIG.DECK_SIZE) return;
    setCards({ ...cards, [k]: n });   // [k]: n … 変数 k の中身（'fu' など）を名前にする書き方
    setDirty(true);
    setNote('');
  }

  function replaceAll(base) {
    setCards(fullCards(base));
    setDirty(true);
    setNote('');
  }

  async function save() {
    const ok = await saveMyDeck(name.trim(), cards);
    if (ok) { setDirty(false); setNote('保存しました'); }
    else setNote('保存できませんでした');
  }

  // 戻る：保存していない変更があれば確認する
  function back() {
    if (!dirty) { router.back(); return; }
    confirmDialog('保存していない変更があります', '変更を破棄して戻りますか？', '破棄して戻る', () => router.back());
  }

  const message = note || (errors.length ? errors.join('\n') : 'このデッキで対戦できます');
  const isNg = !note && errors.length > 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* 上：戻る・デッキ名・枚数 */}
      <View style={styles.head}>
        <Button label="← 戻る" small sub onPress={back} />
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={text => { setName(text); setDirty(true); }}
          maxLength={16}
          placeholder="デッキ名"
          placeholderTextColor={colors.muted}
        />
        <View style={styles.countBox}>
          <Text style={[styles.count, total === CONFIG.DECK_SIZE ? styles.ok : styles.ng]}>{total}</Text>
          <Text style={styles.countMax}>/{CONFIG.DECK_SIZE}</Text>
        </View>
      </View>

      <Text style={styles.split}>駒 {sum(PIECE_KEYS)}　指令 {sum(CMD_KEYS)}</Text>
      <Text style={[styles.msg, isNg && styles.ng]}>{message}</Text>

      {/* カードの一覧（スクロールできる） */}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        <Text style={styles.h}>駒カード</Text>
        {PIECE_KEYS.map(k => <CardRow key={k} k={k} n={cards[k]} canAdd={total < CONFIG.DECK_SIZE} onChange={change} />)}
        <Text style={styles.h}>指令カード</Text>
        {CMD_KEYS.map(k => <CardRow key={k} k={k} n={cards[k]} canAdd={total < CONFIG.DECK_SIZE} onChange={change} />)}
      </ScrollView>

      {/* 下：ボタン */}
      <SafeAreaView edges={['bottom']} style={styles.foot}>
        <Button label="標準に戻す" small sub onPress={() => replaceAll(CONFIG.DECK)} />
        <Button label="全部外す" small sub onPress={() => replaceAll({})} />
        <View style={styles.saveWrap}>
          <Button label="保存" onPress={save} disabled={errors.length > 0} />
        </View>
      </SafeAreaView>
    </SafeAreaView>
  );
}

// カード1種類分の行
function CardRow({ k, n, canAdd, onChange }) {
  const d = CARDS[k];
  const limit = Engine.cardLimit(k);
  const plusOk = n < limit && canAdd;
  // 激化に関係するカードは、マナの丸の色を変える（朱＝自分が激化中だけ、緑＝相手が激化中だけ、ふつうは墨）
  const costColor = d.requires === 'self' ? colors.red : d.requires === 'opp' ? colors.green : colors.ink;

  return (
    <View style={[styles.row, n > 0 && styles.rowIn]}>
      <View style={[styles.kanji, d.kind === 'cmd' && styles.kanjiCmd]}>
        <Text style={[styles.kanjiText, d.kind === 'cmd' && styles.kanjiTextCmd]}>{d.short}</Text>
        <View style={[styles.cost, { backgroundColor: costColor }]}><Text style={styles.costText}>{d.cost}</Text></View>
      </View>
      <View style={styles.info}>
        <Text style={styles.cardName}>{d.name}</Text>
        <Text style={styles.desc}>{d.desc}</Text>
        <Text style={styles.limit}>{limit === Infinity ? '上限なし' : `${limit}枚まで`}</Text>
      </View>
      <View style={styles.ctrl}>
        <RoundButton label="−" enabled={n > 0} onPress={() => onChange(k, -1)} />
        <Text style={styles.n}>{n}</Text>
        <RoundButton label="＋" enabled={plusOk} onPress={() => onChange(k, 1)} />
      </View>
    </View>
  );
}

// ＋・− の丸いボタン
function RoundButton({ label, enabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}   // 押せないときは disabled にする（押しても何も起きない）
      hitSlop={6}            // 見た目より少し広い範囲を押せるようにする（指で押しやすく）
      style={({ pressed }) => [styles.round, !enabled && styles.disabled, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,          // 残りの幅に収まるまで縮めてよい
    color: colors.text,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 16,
  },
  countBox: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 0 },  // 縮まないようにする
  count: { fontSize: 26, fontFamily: MINCHO },
  countMax: { fontSize: 13, color: colors.muted },
  ok: { color: colors.ink },
  ng: { color: colors.red },
  split: { color: colors.muted, fontSize: 13, paddingHorizontal: 14, marginTop: 6 },
  msg: { color: colors.text, fontSize: 13, paddingHorizontal: 14, marginTop: 4, marginBottom: 6 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 12, paddingBottom: 16 },
  h: { color: colors.ink, fontFamily: MINCHO, fontSize: 17, letterSpacing: 2, marginTop: 14, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
    opacity: 0.55,          // 入っていないカードは少し薄く
  },
  rowIn: { opacity: 1 },
  kanji: {
    width: 40, height: 46,
    backgroundColor: colors.panel,
    borderWidth: 1, borderColor: colors.ink,
    alignItems: 'center', justifyContent: 'center',
  },
  kanjiCmd: { backgroundColor: colors.panelDark },
  kanjiText: { color: colors.text, fontSize: 22, fontFamily: MINCHO },
  kanjiTextCmd: { color: colors.red },
  cost: {
    position: 'absolute', top: -8, left: -8, width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  costText: { color: colors.onAccent, fontSize: 11, fontWeight: 'bold' },
  info: { flex: 1, gap: 2 },
  cardName: { color: colors.text, fontWeight: 'bold', fontSize: 14 },
  desc: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  limit: { color: colors.muted, fontSize: 10 },
  ctrl: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: {
    width: 36, height: 36,
    borderWidth: 1, borderColor: colors.ink,
    alignItems: 'center', justifyContent: 'center',
  },
  roundText: { color: colors.text, fontSize: 18, fontWeight: 'bold', lineHeight: 20 },
  n: { color: colors.text, fontSize: 20, fontFamily: MINCHO, minWidth: 20, textAlign: 'center' },
  disabled: { opacity: 0.3 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: colors.ink,
  },
  saveWrap: { flex: 1 },
});
