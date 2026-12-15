// 対局画面の中身（CPU 戦とオンライン対戦で共通）
// 並びは Web 版と同じ：相手のバー → 盤面 → 自分のバー → 説明 → 手札 → ボタン → 起きたことの記録
// 受け取るもの（props）
//   state, me, names … 対局の状態・自分の席・2人の名前
//   ratings          … 2人のレート（ランダムマッチだけ。名前の横に小さく出す）
//   input            … useInput の戻り値（タップの係）
//   events           … useEvents の戻り値（記録・演出の係）
//   clockOffset      … 持ち時間の時計のずれ（オンラインはサーバーとのずれ。CPU 戦は 0）
//   notice           … 説明の下に出す注意（「相手の接続が切れました」など）
//   busy             … true なら「送信中…」（オンラインで、サーバーの返事を待っている間）
//   waitingText      … 相手の番のときの説明（「CPUが考え中…」など）
//   onTitle          … メニューの「タイトルに戻る」
//   onResign         … メニューの「降参する」（オンラインだけ）
//   resultExtra      … 対局後に出すもの（「もう一度」ボタンなど）
import { useState, useEffect } from 'react';
import { View, Text, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Board from './Board';
import Hand, { handHeight } from './Hand';
import Log from './Log';
import Button from './Button';
import { ClockText } from './Clock';
import { Engine } from './game';
import { isSoundOn, setSoundOn } from './sound';
import { resultReason } from './describe';
import { colors, MINCHO } from './colors';

export default function MatchView({ state, me, names, ratings, input, events, clockOffset = 0, notice, busy, waitingText, onTitle, onResign, resultExtra }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { height } = useWindowDimensions();
  const small = height < 720;   // 画面の高さが小さい端末（iPhone SE など）
  const tiny = height < 600;    // とても小さい（iPhone SE を Safari で開いたときなど）：ログ1行・説明2行・すきま狭め
  const logLines = tiny ? 1 : small ? 2 : 4;
  const promptH = tiny ? 44 : PROMPT_H;
  const gapY = tiny ? 3 : GAP_Y;

  // 盤面に使える高さ：画面の高さから、盤面以外の部品（高さは固定）のぶんを引いた残り
  // 盤面以外の部品の高さを固定しておくと、ログや説明文が増えても、手札やメニューの位置が動かない
  const insets = useSafeAreaInsets();
  const [areaH, setAreaH] = useState(0);   // この画面の実際の高さ（onLayout で測る）
  const bottomH = Math.max(logLines * 16, 40);   // いちばん下の段（メニュー＋ログ）の高さ
  const OTHERS = 2 * BAR_H + promptH + handHeight(small) + bottomH + 6 * gapY;
  const boardMax = areaH ? areaH - insets.top - insets.bottom - OTHERS : undefined;
  const opp = 1 - me;
  const mine = state.players[me];
  const { sel } = input;

  // 説明の文（Web 版と同じ考え方：操作の説明があればそれ、なければ今の状況）
  let prompt = input.message;
  let warn = false;
  if (!prompt) {
    if (state.over) prompt = '';
    else if (busy) prompt = '送信中…';
    else if (state.cur !== me) prompt = state.phase === 'reap' ? `${names[opp]}の死神が破壊する駒を選んでいます` : waitingText;
    else if (state.phase === 'reap') { prompt = '死神：破壊する相手の駒を選んでください（ターン終了）'; warn = true; }
    else if (Engine.inCheck(state, me)) { prompt = '王手されています！'; warn = true; }
    else if (!Engine.hasLegalMove(state, me)) { prompt = '動かせる駒がありません。援軍を出すか、パスしてください'; warn = true; }
    else if (state.ambush) prompt = '伏兵：次に援軍に出す駒は、陣以外の空きマスに出せます';
    else if (state.moved) prompt = 'もう1回駒を動かしてください（進軍）';
    else prompt = '援軍・指令のあと、駒を1つ動かすとターン終了です';
  }

  // 説明の欄に出すボタン（指令の「使う」「やめる」、動かせる駒がないときの「パス」）
  let actions = null;
  if (!state.over && sel && sel.confirm) {
    actions = (
      <View style={styles.row}>
        <Button label="やめる" small sub style={styles.actionButton} onPress={input.clearSel} />
        <Button label="使う" small style={styles.actionButton} onPress={input.confirmCommand} />
      </View>
    );
  } else if (!state.over && input.canPass) {
    actions = <View style={styles.row}><Button label="パス" small style={styles.actionButton} onPress={input.pass} /></View>;
  }

  // カードが今使えるか（使えないカードは暗く表示する）
  const usable = card => {
    if (!input.myTurn) return false;
    const d = card.key && Engine.CARDS[card.key];
    return d.kind === 'piece' ? Engine.canSummon(state, me, card.id) : Engine.canCmd(state, me, card.id);
  };

  return (
    // onLayout … 画面に置かれたときに、実際の大きさを教えてもらう
    <SafeAreaView style={[styles.screen, { gap: gapY }]} onLayout={e => setAreaH(e.nativeEvent.layout.height)}>
      <PlayerBar name={names[opp]} rating={ratings && ratings[opp]} player={state.players[opp]} active={!state.over && state.cur === opp}
        clock={<ClockText state={state} p={opp} offset={clockOffset} />} />

      <Board
        state={state}
        me={me}
        sel={sel}
        reapTargets={input.reapTargets}
        onCellPress={input.onCellPress}
        fx={events.fx}
        onFxDone={events.removeFx}
        shake={events.shake}
        banner={events.banner}
        onBannerDone={events.clearBanner}
        gekika={mine.gekika}
        maxHeight={boardMax}
      />

      <PlayerBar name={names[me] === 'あなた' ? 'あなた' : `${names[me]}（あなた）`} rating={ratings && ratings[me]} player={mine} active={!state.over && state.cur === me}
        clock={<ClockText state={state} p={me} offset={clockOffset} />} />

      {/* 説明（高さは固定）。通信の様子（notice）や、「パス」「使う」「やめる」のボタンもここに出す */}
      <View style={[styles.prompt, { height: promptH }]}>
        {notice}
        {!!prompt && !(actions && tiny) && <Text style={[styles.promptText, warn && styles.warn]}
          numberOfLines={actions ? 1 : (tiny ? 2 : 3) - (notice ? 1 : 0)}>{prompt}</Text>}
        {actions}
      </View>

      {state.over ? (
        // 対局後：結果
        <View style={styles.result}>
          {/* 勝ち負けは、朱の判子のような四角に1文字で出す */}
          <View style={styles.resultRow}>
            <View style={[styles.seal, state.winner !== me && styles.sealLose]}>
              <Text style={[styles.sealText, state.winner !== me && styles.sealTextLose]}>{state.winner === me ? '勝' : '負'}</Text>
            </View>
            <Text style={styles.resultReason}>{resultReason(state.reason, state.winner === me)}</Text>
          </View>
          {resultExtra}
        </View>
      ) : (
        <>
          <Hand
            cards={mine.hand}
            usable={usable}
            selectedId={sel && sel.type === 'card' ? sel.cardId : null}
            onCardPress={input.onCardPress}
          />
        </>
      )}

      {/* いちばん下の段：左にメニュー、右に起きたことの記録 */}
      <View style={[styles.bottom, { height: bottomH }]}>
        <Button label="メニュー" small sub style={styles.menuButton} onPress={() => setMenuOpen(true)} />
        <View style={styles.flex1}><Log lines={events.log} max={logLines} /></View>
      </View>
      {/* 盤面以外の部品の高さはすべて固定なので、ログや説明文が増えても、手札・メニューの位置は変わらない。
          余った高さは、いちばん下のこのすきまになる */}
      <View style={styles.spacer} />

      <Menu
        visible={menuOpen}
        over={state.over}
        onClose={() => setMenuOpen(false)}
        onTitle={() => { setMenuOpen(false); onTitle(); }}
        onResign={onResign && (() => { setMenuOpen(false); onResign(); })}
      />
    </SafeAreaView>
  );
}

// プレイヤー1人分の情報（名前・マナ・持ち時間・手札と山札の枚数）
// オンラインでは相手の手札・山札の中身は届かず、枚数（handCount・deckCount）だけが届く
function PlayerBar({ name, rating, player, active, clock }) {
  const hand = player.handCount ?? player.hand.length;   // ?? … 左が null/undefined のときだけ右を使う
  const deck = player.deckCount ?? player.deck.length;
  return (
    <View style={[styles.bar, active && styles.barActive]}>
      <View style={styles.barLeft}>
        <View style={styles.nameRow}>
          <Text style={styles.barName} numberOfLines={1}>{name}</Text>
          {player.gekika && <Text style={styles.gekika}>激化</Text>}
        </View>
        {rating != null && <Text style={styles.barRating}>レート {rating}</Text>}
      </View>
      {/* マナ：使えるぶんは朱の菱形、使ったぶんは枠だけの菱形（全部で「上限」の数だけ並ぶ） */}
      <View style={styles.mana} accessible accessibilityLabel={`マナ ${player.mana} / ${player.maxMana}`}>
        {Array.from({ length: Math.max(player.maxMana, player.mana) }, (_, i) => (
          <View key={i} style={[styles.manaDot, i < player.mana ? styles.manaOn : styles.manaOff]} />
        ))}
      </View>
      <View style={styles.barRight}>
        {clock}
        <Text style={styles.barInfo}>手札{hand}・山札{deck}</Text>
      </View>
    </View>
  );
}

// メニュー（Web 版と同じ項目）
// Modal … 今の画面の上に重ねて出す画面。transparent にすると、後ろの対局画面が透けて見える
function Menu({ visible, over, onClose, onTitle, onResign }) {
  const [soundOn, setOn] = useState(isSoundOn());
  useEffect(() => { if (visible) setOn(isSoundOn()); }, [visible]);   // 開くたびに、今の設定を読み直す
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.menuBack}>
        <View style={styles.menu}>
          <Text style={styles.menuTitle}>メニュー</Text>
          <View style={styles.menuRule} />
          {!over && <Button label="対局に戻る" onPress={onClose} />}
          <Button label="ルール" sub onPress={() => { onClose(); router.push('/rules'); }} />
          <Button label={`BGM・効果音：${soundOn ? 'ON' : 'OFF'}`} sub onPress={() => { setSoundOn(!soundOn); setOn(!soundOn); }} />
          {onResign && !over && <Button label="降参する" sub onPress={onResign} />}
          <Button label="タイトルに戻る" sub onPress={onTitle} />
        </View>
      </View>
    </Modal>
  );
}

// 盤面以外の部品の高さ（固定）
const BAR_H = 50;        // プレイヤーのバー
const PROMPT_H = 64;     // 説明の欄（3行ぶん、またはボタン＋1行）
const GAP_Y = 6;         // 部品と部品のすきま

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: GAP_Y,
    paddingHorizontal: 8,
  },
  bar: {
    width: '100%',
    height: BAR_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 左・真ん中・右に散らす
    backgroundColor: colors.panel,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  barActive: {
    borderLeftColor: colors.accent,   // 手番の人のバーは、左に朱の線を引いて目立たせる
  },
  barLeft: { flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barName: { color: colors.text, fontWeight: 'bold', fontSize: 14, flexShrink: 1 },
  gekika: { color: colors.red, borderWidth: 1, borderColor: colors.red, fontSize: 10, fontWeight: 'bold', paddingHorizontal: 4 },
  barRating: { color: colors.muted, fontSize: 11 },
  mana: { flexDirection: 'row', gap: 5, paddingHorizontal: 6 },
  manaDot: { width: 8, height: 8, transform: [{ rotate: '45deg' }] },
  manaOn: { backgroundColor: colors.red },
  manaOff: { borderWidth: 1, borderColor: colors.muted },
  barRight: { alignItems: 'flex-end' },
  barInfo: { color: colors.muted, fontSize: 11 },
  prompt: {
    width: '100%',
    height: PROMPT_H,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  promptText: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  warn: { color: colors.red, fontWeight: 'bold' },
  row: { flexDirection: 'row', gap: 8 },
  spacer: { flex: 1, minHeight: 0 },
  bottom: { width: '100%', flexDirection: 'row', gap: 8 },
  menuButton: { width: 84, paddingHorizontal: 4 },
  actionButton: { minWidth: 96 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  result: { width: '100%', alignItems: 'center', gap: 10, paddingVertical: 6 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  seal: {
    width: 52, height: 52, borderWidth: 3, borderColor: colors.red, borderRadius: 6,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }],
  },
  sealLose: { borderColor: colors.ink },
  sealText: { fontFamily: MINCHO, fontSize: 30, color: colors.red },
  sealTextLose: { color: colors.ink },
  resultReason: { color: colors.text, fontSize: 14, flexShrink: 1 },
  menuBack: {
    flex: 1,
    backgroundColor: 'rgba(27,23,18,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: { width: 290, gap: 10, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.ink, paddingVertical: 22, paddingHorizontal: 20 },
  menuTitle: { color: colors.text, fontFamily: MINCHO, fontSize: 22, letterSpacing: 2, textAlign: 'center' },
  menuRule: { height: 1, backgroundColor: colors.ink, marginBottom: 6 },
});
