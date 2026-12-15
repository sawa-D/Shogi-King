// Myデッキ（デッキを組む画面）
// 上から：デッキ名と枚数 → 「デッキの中身」の帯 → 駒・指令のタブ → カードの格子 → ボタン
// カードを押すと、下から説明の欄（シート）が出てきて、そこで枚数を変える
import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Button from '../src/Button';
import { Icon, IconButton } from '../src/Icon';
import { Engine, CARDS, CONFIG } from '../src/game';
import { loadMyDeck, saveMyDeck } from '../src/storage';
import { confirmDialog } from '../src/confirm';
import { colors, MINCHO } from '../src/colors';

// デッキに入れられるカード（龍などの「トークン」は除く）。マナの少ない順に並べる
// sort は「並べ替え」。a.cost - b.cost が負なら a を前にする。同じマナなら元の順のまま
const KEYS = Object.keys(CARDS).filter(k => !CARDS[k].token);
const byCost = keys => [...keys].sort((a, b) => CARDS[a].cost - CARDS[b].cost);
const PIECE_KEYS = byCost(KEYS.filter(k => CARDS[k].kind === 'piece'));
const CMD_KEYS = byCost(KEYS.filter(k => CARDS[k].kind === 'cmd'));
const ALL_KEYS = [...PIECE_KEYS, ...CMD_KEYS];   // 中身の帯もこの順に並べる

// 全カードの枚数を持つ形にする（入っていないカードは 0）
const fullCards = base => Object.fromEntries(KEYS.map(k => [k, base[k] || 0]));

// マナの丸の色：墨＝いつでも、朱＝自分が激化中だけ、緑＝相手が激化中だけ
const costColor = d => d.requires === 'self' ? colors.red : d.requires === 'opp' ? colors.green : colors.ink;
const whenText = d => d.requires === 'self' ? '自分が激化中だけ使える' : d.requires === 'opp' ? '相手が激化中だけ使える' : 'いつでも使える';
const CHIP_H = 44;   // デッキの中身の、小さなカード1枚の高さ
const limitText = k => Engine.cardLimit(k) === Infinity ? '∞' : Engine.cardLimit(k);

export default function Deck() {
  const [cards, setCards] = useState(null);   // 編集中の枚数 { fu:5, kin:1, ... }。読み込むまでは null
  const [name, setName] = useState('Myデッキ');
  const [dirty, setDirty] = useState(false);  // 保存していない変更があるか
  const [note, setNote] = useState('');       // 枚数の下に出す一言
  const [tab, setTab] = useState('piece');    // 表示中のタブ（'piece' / 'cmd'）
  const [open, setOpen] = useState(null);     // 説明の欄を出しているカード（なければ null）
  const [many, setMany] = useState(false);    // 並び順：false = マナの少ない順、true = マナの多い順
  const [pageW, setPageW] = useState(0);      // 横にめくる1ページの幅（onLayout で測る）
  const pager = useRef(null);                 // 横にめくる ScrollView（タブを押したときに動かすため）
  const goingTo = useRef(null);               // タブを押して、めくっている最中の行き先（指でめくっているときは null）
  const stripRef = useRef(null);              // デッキの中身の ScrollView（スクロールバーを一瞬見せるため）
  const stripRows = useRef(0);                // デッキの中身が今何段か
  const { width } = useWindowDimensions();

  // 画面を開いたときに1回だけ、保存してあるデッキを読み込む
  useEffect(() => {
    async function load() {
      const my = await loadMyDeck();
      if (my) {
        setCards(fullCards(my.cards));
        setName(my.name);
        if (Engine.deckErrors(my.cards).length) setNote('ルールが変わったため、組み直して保存してください');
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
  const full = total >= CONFIG.DECK_SIZE;
  const sum = keys => keys.reduce((a, k) => a + cards[k], 0);

  // 枚数を変える（delta は +1 か -1）
  function change(k, delta) {
    const n = cards[k] + delta;
    if (n < 0 || n > Engine.cardLimit(k)) return;
    if (delta > 0 && full) return;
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

  // 枚数の下の一言。枚数の過不足がいちばん大事なので、先に出す
  const diff = CONFIG.DECK_SIZE - total;
  let message, ng = false;
  if (diff > 0) { message = `あと${diff}枚入れてください`; ng = true; }
  else if (diff < 0) { message = `${-diff}枚多すぎます`; ng = true; }
  else if (errors.length) { message = errors[0]; ng = true; }
  else message = note || 'このデッキで対戦できます';

  // カードの格子：横に4枚。画面の幅から1枚の幅を計算する（Web の広い画面では 520px まで）
  const gridW = (pageW || Math.min(width, 520)) - 32;   // ページの幅から、左右の余白を引いた幅
  const cardW = Math.floor((gridW - 3 * 8) / 4);

  // タブを押したとき：そのページまで横にめくる
  function goTab(kind) {
    setTab(kind);
    if (kind === tab || !pager.current || !pageW) return;
    goingTo.current = kind;   // 着くまでは、下の onPagerScroll にタブを変えさせない
    pager.current.scrollTo({ x: kind === 'cmd' ? pageW : 0, animated: true });
  }

  // 指でめくっている途中も、半分を越えたらタブの下線を切り替える
  function onPagerScroll(e) {
    if (!pageW) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / pageW);   // 0 = 駒、1 = 指令
    const kind = i === 1 ? 'cmd' : 'piece';
    // タブを押して動いている最中は、途中の位置でタブを変えない（変えると、下線が行ったり戻ったりして見える）
    if (goingTo.current) {
      if (kind === goingTo.current && Math.abs(e.nativeEvent.contentOffset.x - i * pageW) < 1) goingTo.current = null;   // 着いた
      return;
    }
    if (kind !== tab) setTab(kind);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* 上：戻る・デッキ名（押すと書き換えられる）・枚数 */}
      <View style={styles.head}>
        <View style={styles.backWrap}><IconButton name="back" label="戻る" onPress={back} /></View>
        <View style={styles.nameBox}>
          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={text => { setName(text); setDirty(true); }}
            maxLength={16}
            placeholder="デッキ名"
            placeholderTextColor={colors.muted}
            accessibilityLabel="デッキ名"
          />
          <Icon name="pen" size={14} color={colors.muted} />
        </View>
        <View style={styles.countBox}>
          <Text style={[styles.count, ng && styles.ng]}>{total}</Text>
          <Text style={styles.countMax}>/{CONFIG.DECK_SIZE}</Text>
        </View>
      </View>
      <Text style={[styles.msg, ng && styles.ng]} numberOfLines={2}>{message}</Text>

      {/* デッキの中身：入っているカードを小さく並べる（押すと1枚減らす） */}
      <View style={styles.stripHead}>
        <Text style={styles.label}>デッキの中身</Text>
        <Text style={styles.small}>押すと1枚減らす</Text>
      </View>
      {/* 枠の高さは2段ぶんで固定。3段以上になったら、枠の中を縦にスクロールして見る
          （枠が伸びると、下のタブや一覧の位置がずれてしまうため） */}
      <ScrollView ref={stripRef} style={styles.strip} contentContainerStyle={styles.stripContent}
        showsVerticalScrollIndicator persistentScrollbar
        onContentSizeChange={(w, h) => {
          // 段が増えて枠からはみ出したときは、スクロールバーを一瞬見せて「まだ下にある」と知らせる
          const rows = Math.round((h - 16 + 6) / (CHIP_H + 6));
          if (rows > 2 && rows > stripRows.current && stripRef.current) stripRef.current.flashScrollIndicators();
          stripRows.current = rows;
        }}>
        {ALL_KEYS.filter(k => cards[k] > 0).map(k => (
          <Pressable key={k} onPress={() => change(k, -1)} accessibilityRole="button"
            accessibilityLabel={`${CARDS[k].name} ${cards[k]}枚。押すと1枚減らす`}
            style={({ pressed }) => [styles.chip, CARDS[k].kind === 'cmd' && styles.cmdBg, pressed && styles.pressed]}>
            <Text style={[styles.chipKanji, CARDS[k].kind === 'cmd' && styles.redText, cards[k] > 1 && { marginBottom: 10 }]}>{CARDS[k].short}</Text>
            {cards[k] > 1 && <Text style={styles.chipN}>×{cards[k]}</Text>}
          </Pressable>
        ))}
        {total === 0 && <Text style={styles.small}>まだ何も入っていません</Text>}
      </ScrollView>

      {/* タブ：駒カード / 指令カード（右の数字はデッキに入っている枚数） */}
      <View style={styles.tabs} accessibilityRole="tablist">
        <Tab label="駒カード" n={sum(PIECE_KEYS)} on={tab === 'piece'} onPress={() => goTab('piece')} />
        <Tab label="指令カード" n={sum(CMD_KEYS)} on={tab === 'cmd'} onPress={() => goTab('cmd')} />
        <View style={styles.flex1} />
        {/* 押すと、マナの少ない順 ⇔ 多い順 を切り替える */}
        <Pressable onPress={() => setMany(!many)} hitSlop={8} accessibilityRole="button"
          accessibilityLabel={`並び順：マナの${many ? '多い' : '少ない'}順。押すと切り替え`}
          style={({ pressed }) => [styles.sortBtn, pressed && styles.pressed]}>
          <Text style={styles.sortText}>マナの{many ? '多い' : '少ない'}順</Text>
          <Icon name={many ? 'down' : 'up'} size={12} color={colors.muted} width={2} />
        </Pressable>
      </View>

      {/* カードの格子。駒と指令の2ページを横に並べ、指でめくれるようにする
          学習ポイント：horizontal（横向き）＋ pagingEnabled（1ページずつ止まる）の ScrollView。
          その中の各ページは、縦にスクロールする ScrollView（種類が増えても下に続けられる） */}
      <View style={styles.pagerWrap} onLayout={e => setPageW(e.nativeEvent.layout.width)}>
        {pageW > 0 && (
          // bounces={false} … 端まで行ったとき、行き過ぎて跳ね返る動き（iPhone）をしない
          // overScrollMode="never" … Android の、端で光る・伸びる動きもしない
          // directionalLockEnabled … 縦にスクロールしているときは、横にめくれないようにする
          // decelerationRate="fast" … 指を離したら、すっと次のページに止まる
          <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            bounces={false} overScrollMode="never" directionalLockEnabled decelerationRate="fast"
            onScroll={onPagerScroll} scrollEventThrottle={16}
            onScrollBeginDrag={() => { goingTo.current = null; }}   // 途中で指でさわったら、指の動きに任せる
            onMomentumScrollEnd={() => { goingTo.current = null; }}>
            {[['piece', PIECE_KEYS], ['cmd', CMD_KEYS]].map(([kind, list]) => {
              // マナの多い順のときは、マナの大きいほうを前に並べ直す（同じマナどうしの順番はそのまま）
              // sort は元の配列を書き換えてしまうので、[...list] でコピーしてから並べる
              const keys = many ? [...list].sort((a, b) => CARDS[b].cost - CARDS[a].cost) : list;
              return (
              <ScrollView key={kind} style={{ width: pageW }} contentContainerStyle={styles.gridContent}>
                <View style={styles.grid}>
                  {keys.map(k => (
                    <GridCard key={k} k={k} n={cards[k]} width={cardW} selected={open === k} onPress={() => setOpen(k)} />
                  ))}
                </View>
                <View style={styles.legend}>
                  <Text style={styles.small}>マナの丸：</Text>
                  <Dot color={colors.ink} label="いつでも" />
                  <Dot color={colors.red} label="自分が激化中だけ" />
                  <Dot color={colors.green} label="相手が激化中だけ" />
                </View>
              </ScrollView>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* 下：ボタン */}
      <SafeAreaView edges={['bottom']} style={styles.foot}>
        <Button label="標準に戻す" small sub style={styles.flex1} onPress={() => replaceAll(CONFIG.DECK)} />
        <Button label="全部外す" small sub style={styles.flex1} onPress={() => replaceAll({})} />
        <Button label="保存" style={styles.save} onPress={save} disabled={errors.length > 0} />
      </SafeAreaView>

      {/* 説明の欄（下から出てくる）。外側を押すか「×」で閉じる */}
      <Modal visible={!!open} transparent animationType="slide" onRequestClose={() => setOpen(null)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(null)} accessibilityLabel="閉じる" />
        {open && <Sheet k={open} n={cards[open]} full={full} onChange={change} onClose={() => setOpen(null)} />}
      </Modal>
    </SafeAreaView>
  );
}

function Tab({ label, n, on, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && styles.tabOn]}>
      <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}<Text style={styles.tabN}> {n}枚</Text></Text>
    </Pressable>
  );
}

function Dot({ color, label }) {
  return (
    <View style={styles.dotItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

// マナの数字の丸
function Cost({ d, size = 18 }) {
  return (
    <View style={[styles.cost, { width: size, height: size, borderRadius: size / 2, backgroundColor: costColor(d) }]}>
      <Text style={[styles.costText, { fontSize: size * 0.6 }]}>{d.cost}</Text>
    </View>
  );
}

// 格子の1枚。入っているカードは実線、入っていないカードは点線の枠（文字は薄くしない）
function GridCard({ k, n, width, selected, onPress }) {
  const d = CARDS[k];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${d.name}、マナ${d.cost}、${n}枚入っている`}
      style={({ pressed }) => [
        styles.card, { width },
        n > 0 ? (d.kind === 'cmd' ? styles.cmdBg : styles.pieceBg) : styles.cardOut,
        selected && styles.cardSel,
        pressed && styles.pressed,
      ]}>
      <View style={styles.costPos}><Cost d={d} /></View>
      <Text style={[styles.cardKanji, d.kind === 'cmd' && styles.redText]}>{d.short}</Text>
      <Text style={styles.cardName}>{d.name}</Text>
      <Text style={[styles.cardN, n > 0 && styles.cardNIn]}>{n}<Text style={styles.cardLimit}>/{limitText(k)}</Text></Text>
    </Pressable>
  );
}

// ---------- 説明の欄 ----------
function Sheet({ k, n, full, onChange, onClose }) {
  const d = CARDS[k];
  const limit = Engine.cardLimit(k);
  const atLimit = n >= limit;
  return (
    <SafeAreaView edges={['bottom']} style={styles.sheet}>
      <View style={styles.sheetTop}>
        <View style={styles.handle} />
        <View style={styles.close}><IconButton name="close" label="閉じる" onPress={onClose} /></View>
      </View>

      <View style={styles.sheetHead}>
        <View style={[styles.bigCard, d.kind === 'cmd' ? styles.cmdBg : styles.pieceBg]}>
          <Text style={[styles.bigKanji, d.kind === 'cmd' && styles.redText]}>{d.short}</Text>
          <View style={styles.bigCost}><Cost d={d} size={24} /></View>
        </View>
        <View style={styles.flex1}>
          <View style={styles.nameRow}>
            <Text style={styles.sheetName}>{d.name}</Text>
            <Text style={styles.small}>{d.kind === 'piece' ? '駒' : '指令'}・マナ{d.cost}</Text>
          </View>
          <Text style={styles.sheetDesc}>{d.desc}</Text>
          <Text style={[styles.small, d.requires && { color: costColor(d), fontWeight: 'bold' }]}>
            マナの丸が{d.requires === 'self' ? '朱' : d.requires === 'opp' ? '緑' : '墨'}：{whenText(d)}
          </Text>
        </View>
      </View>

      {d.kind === 'piece' ? <MoveDiagram d={d} /> : <CmdInfo d={d} />}

      <View style={styles.sheetCount}>
        <View style={styles.flex1}>
          <Text style={styles.body}>デッキに入っている枚数</Text>
          <Text style={styles.small}>{limit === Infinity ? '何枚でも入れられます' : `${limit}枚まで入れられます`}</Text>
        </View>
        <SquareButton label="−" enabled={n > 0} onPress={() => onChange(k, -1)} />
        <Text style={styles.sheetN}>{n}</Text>
        <SquareButton label="＋" enabled={!atLimit && !full} onPress={() => onChange(k, 1)} />
      </View>
      {/* ＋が押せないときは、理由を書く。
          理由がないときも同じ高さの行を空けておく（行が出たり消えたりすると、欄の高さが変わって上下に動いて見えるため） */}
      <Text style={styles.why} numberOfLines={1}>
        {atLimit ? `上限の${limit}枚に達しています`
          : full ? `デッキが${CONFIG.DECK_SIZE}枚なので、ほかのカードを減らすと入れられます` : ' '}
      </Text>
      <Text style={styles.why}>外側を押しても閉じます</Text>
    </SafeAreaView>
  );
}

function SquareButton({ label, enabled, onPress }) {
  return (
    <Pressable onPress={onPress} disabled={!enabled} hitSlop={4} accessibilityRole="button"
      accessibilityLabel={label === '＋' ? '1枚増やす' : '1枚減らす'} accessibilityState={{ disabled: !enabled }}
      style={({ pressed }) => [styles.square, !enabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={styles.squareText}>{label}</Text>
    </Pressable>
  );
}

// 駒の動ける範囲を、5×5 の小さな盤で描く（カードのデータ step / slide / range から作る）
//   step … 1マスだけ動ける向き [前へ何マス, 右へ何マス]
//   slide … range マス先まで、まっすぐ進める向き（途中に駒があると止まる）
//   launcher … 砲兵。前の3マスの味方の歩兵を、2マス先へ撃ち出せる
function MoveDiagram({ d }) {
  const center = d.launcher ? [3, 2] : [2, 2];   // 砲兵は撃ち出す先まで見せるため、駒を1段下に置く
  const dots = new Set(), boxes = new Set(), rings = new Set();
  const at = (f, s) => `${center[0] - f},${center[1] + s}`;   // 「前へ f、右へ s」のマス → "行,列"
  for (const [f, s] of d.step || []) dots.add(at(f, s));
  for (const [f, s] of d.slide || []) for (let i = 1; i <= d.range; i++) dots.add(at(f * i, s * i));
  if (d.launcher) for (const s of [-1, 0, 1]) { boxes.add(at(1, s)); rings.add(at(3, s)); }

  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const key = `${r},${c}`;
    cells.push(
      <View key={key} style={[styles.mCell, boxes.has(key) && styles.mBox]}>
        {r === center[0] && c === center[1] ? <Text style={styles.mPiece}>{d.short}</Text>
          : dots.has(key) ? <View style={styles.mDot} />
          : rings.has(key) ? <View style={styles.mRing} />
          : boxes.has(key) ? <Text style={styles.mFu}>歩</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.moveRow}>
      <View style={styles.mBoard} accessibilityLabel="動ける範囲">{cells}</View>
      <View style={styles.flex1}>
        <Text style={styles.small}><Text style={{ color: colors.red }}>●</Text> 動けるマス（相手の駒なら取れる）</Text>
        {d.launcher && <Text style={styles.small}><Text style={{ color: colors.ochre }}>□</Text> ここに味方の歩兵がいると撃ち出せる（移動の代わり）</Text>}
        {d.launcher && <Text style={styles.small}><Text style={{ color: colors.ochre }}>○</Text> 歩兵が飛んでいく先</Text>}
        <Text style={styles.small}>真ん中がこの駒の位置。上が前。</Text>
        {d.slide && <Text style={styles.small}>途中に駒があると、その先へは行けない。</Text>}
      </View>
    </View>
  );
}

// 指令の使い方（動きの図の代わり）
function CmdInfo({ d }) {
  // 選ぶもの：targets の説明文から「〜を選んでください」を取って使う
  const picks = (d.targets || []).map(t => t.label.replace(/を選んでください$/, ''));
  const enemy = (d.targets || []).some(t => t.side === 'enemy');
  const when = d.requires === 'self' ? '自分が激化中のターンに' : d.requires === 'opp' ? '相手が激化中のとき、自分のターンに' : '自分のターンに';
  return (
    <View style={styles.cmdBox}>
      <InfoRow label="使うとき" text={`${when}、マナを${d.cost}使う`} />
      <InfoRow label="選ぶもの" text={picks.length ? picks.join('\n') : 'なし（すぐに効く）'} />
      {enemy && <InfoRow label="使えない" text="防人に守られた駒（防人と、その周り8マスの駒）" ai />}
    </View>
  );
}

function InfoRow({ label, text, ai }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.small, styles.infoLabel]}>{label}</Text>
      <Text style={[styles.body, styles.flex1, ai && { color: colors.ai, fontWeight: 'bold' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  flex1: { flex: 1 },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.3 },
  redText: { color: colors.red },
  small: { fontSize: 11, color: colors.muted, lineHeight: 17 },
  body: { fontSize: 13, color: colors.text, lineHeight: 20 },
  label: { fontSize: 11, letterSpacing: 2, color: colors.muted },
  pieceBg: { backgroundColor: colors.panel },
  cmdBg: { backgroundColor: colors.panelDark },

  // 上
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  backWrap: { marginLeft: -12 },
  nameBox: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6,
    borderBottomWidth: 1, borderBottomColor: colors.rule, borderStyle: 'dashed',
  },
  nameInput: { flex: 1, minWidth: 0, fontFamily: MINCHO, fontSize: 22, color: colors.ink, paddingVertical: 4 },
  countBox: { flexDirection: 'row', alignItems: 'baseline', marginLeft: 8 },
  count: { fontFamily: MINCHO, fontSize: 30, color: colors.ink },
  countMax: { fontSize: 13, color: colors.muted },
  ng: { color: colors.red },
  msg: { textAlign: 'right', fontSize: 12, fontWeight: 'bold', color: colors.ink, marginTop: 2 },

  // デッキの中身
  stripHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 },
  strip: {
    flexGrow: 0, flexShrink: 0,              // 中身が増えても、枠の高さは変えない
    height: 2 * CHIP_H + 6 + 16 + 12,        // 2段ぶん（カード2枚＋すきま＋上下の余白）＋3段目の上を少しのぞかせる
    marginTop: 6, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.ink,
  },
  stripContent: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 8, paddingRight: 8 },
  chip: {
    width: 38, height: CHIP_H, borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.panel,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  chipKanji: { fontFamily: MINCHO, fontSize: 19, color: colors.ink },
  chipN: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 13, lineHeight: 13,
    backgroundColor: colors.ink, color: colors.onAccent, fontSize: 9, fontWeight: 'bold', textAlign: 'center',
  },

  // タブ
  tabs: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8, borderBottomWidth: 1, borderBottomColor: colors.ink },
  tab: { paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: colors.accent },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: 'bold' },
  tabN: { fontSize: 11, color: colors.muted, fontWeight: 'normal' },
  sortBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingBottom: 10, paddingLeft: 8 },
  sortText: { fontSize: 11, color: colors.muted },

  // 格子
  // 横にめくる部分は、画面の左右の余白（16）の外まで広げる。めくるとき、端から端まで動いて見えるように
  pagerWrap: { flex: 1, marginHorizontal: -16 },
  gridContent: { paddingTop: 10, paddingBottom: 12, paddingHorizontal: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { height: 98, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 2 },
  cardOut: { borderStyle: 'dashed', borderColor: colors.muted, backgroundColor: 'transparent' },
  cardSel: { borderWidth: 3, borderColor: colors.accent, borderStyle: 'solid' },
  costPos: { position: 'absolute', top: 4, left: 4 },
  cost: { alignItems: 'center', justifyContent: 'center' },
  costText: { color: colors.onAccent, fontWeight: 'bold' },
  cardKanji: { fontFamily: MINCHO, fontSize: 30, lineHeight: 34, color: colors.ink, marginTop: 6 },
  cardName: { fontSize: 12, fontWeight: 'bold', color: colors.ink },
  cardN: { position: 'absolute', right: 5, bottom: 3, fontSize: 11, color: colors.muted },
  cardNIn: { color: colors.ink, fontWeight: 'bold' },
  cardLimit: { color: colors.muted, fontWeight: 'normal' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginTop: 10 },
  dotItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },

  // 下のボタン
  foot: { flexDirection: 'row', gap: 8, paddingTop: 12, paddingBottom: 8, borderTopWidth: 1, borderTopColor: colors.ink },
  save: { flex: 1.3 },

  // 説明の欄
  backdrop: { flex: 1, backgroundColor: 'rgba(27,23,18,0.55)' },
  sheet: {
    backgroundColor: colors.bg, borderTopWidth: 2, borderTopColor: colors.ink,
    paddingHorizontal: 20, paddingBottom: 16, gap: 12,
    width: '100%', maxWidth: 520, alignSelf: 'center',
  },
  sheetTop: { height: 44, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 40, height: 4, backgroundColor: colors.rule },
  close: { position: 'absolute', right: -12, top: 0 },
  sheetHead: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  bigCard: { width: 76, height: 98, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  bigKanji: { fontFamily: MINCHO, fontSize: 42, color: colors.ink },
  bigCost: { position: 'absolute', top: -9, left: -9 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  sheetName: { fontFamily: MINCHO, fontSize: 24, color: colors.ink },
  sheetDesc: { fontSize: 14, lineHeight: 22, color: colors.text, marginVertical: 4 },
  moveRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  mBoard: { width: 5 * 22 + 6, flexDirection: 'row', flexWrap: 'wrap', gap: 1, padding: 1, backgroundColor: colors.ink },
  mCell: { width: 22, height: 22, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  mBox: { borderWidth: 2, borderColor: colors.ochre },
  mPiece: { fontFamily: MINCHO, fontSize: 14, color: colors.ink },
  mDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.red },
  mRing: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.ochre },
  mFu: { fontSize: 9, fontWeight: 'bold', color: '#7a4f0e' },
  cmdBox: { borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.panel, padding: 12, gap: 6 },
  infoRow: { flexDirection: 'row', gap: 8 },
  infoLabel: { width: 56, lineHeight: 20 },
  sheetCount: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.rule, paddingTop: 12 },
  square: { width: 48, height: 48, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  squareText: { fontSize: 22, color: colors.ink },
  sheetN: { fontFamily: MINCHO, fontSize: 28, color: colors.ink, width: 36, textAlign: 'center' },
  why: { fontSize: 11, lineHeight: 16, height: 16, color: colors.muted, textAlign: 'center', marginTop: -4 },
});
