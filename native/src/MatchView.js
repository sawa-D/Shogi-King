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
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Board from './Board';
import Hand from './Hand';
import Log from './Log';
import Button from './Button';
import { ClockText } from './Clock';
import { Engine } from './game';
import { isSoundOn, setSoundOn } from './sound';
import { resultReason } from './describe';
import { colors } from './colors';

export default function MatchView({ state, me, names, ratings, input, events, clockOffset = 0, notice, busy, waitingText, onTitle, onResign, resultExtra }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { height } = useWindowDimensions();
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

  // カードが今使えるか（使えないカードは暗く表示する）
  const usable = card => {
    if (!input.myTurn) return false;
    const d = card.key && Engine.CARDS[card.key];
    return d.kind === 'piece' ? Engine.canSummon(state, me, card.id) : Engine.canCmd(state, me, card.id);
  };

  return (
    <SafeAreaView style={styles.screen}>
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
      />

      <PlayerBar name={names[me] === 'あなた' ? 'あなた' : `${names[me]}（あなた）`} rating={ratings && ratings[me]} player={mine} active={!state.over && state.cur === me}
        clock={<ClockText state={state} p={me} offset={clockOffset} />} />

      {/* 説明（対象のない指令を選んだときは「使う」「やめる」も出す） */}
      <View style={styles.prompt}>
        {!!prompt && <Text style={[styles.promptText, warn && styles.warn]}>{prompt}</Text>}
        {sel && sel.confirm && (
          <View style={styles.row}>
            <Button label="使う" small onPress={input.confirmCommand} />
            <Button label="やめる" small sub onPress={input.clearSel} />
          </View>
        )}
      </View>
      {notice}

      {state.over ? (
        // 対局後：結果
        <View style={styles.result}>
          <Text style={styles.resultTitle}>{state.winner === me ? '勝利！' : '敗北…'}</Text>
          <Text style={styles.resultReason}>{resultReason(state.reason, state.winner === me)}</Text>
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
          {/* ボタン（メニューと、動かせる駒がないときだけパス） */}
          <View style={styles.controls}>
            <View style={styles.flex1}><Button label="メニュー" sub onPress={() => setMenuOpen(true)} /></View>
            {input.canPass && <View style={styles.flex2}><Button label="パス" onPress={input.pass} /></View>}
          </View>
        </>
      )}

      <Log lines={events.log} max={height < 720 ? 2 : 4} />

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
        <Text style={styles.barName} numberOfLines={1}>{name}{player.gekika ? '（激化）' : ''}</Text>
        {rating != null && <Text style={styles.barRating}>レート {rating}</Text>}
      </View>
      <Text style={styles.mana}>
        {'◆'.repeat(player.mana)}
        <Text style={styles.manaOff}>{'◇'.repeat(Math.max(0, player.maxMana - player.mana))}</Text>
      </Text>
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

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 左・真ん中・右に散らす
    backgroundColor: colors.panel,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  barActive: {
    borderColor: colors.accent,   // 手番の人のバーを金色のふちで目立たせる
  },
  barLeft: { flexShrink: 1 },
  barName: { color: colors.text, fontWeight: 'bold', fontSize: 13 },
  barRating: { color: colors.muted, fontSize: 11 },
  mana: { color: '#7fc8ff', fontSize: 15, letterSpacing: 1 },
  manaOff: { color: '#4a5a66' },
  barRight: { alignItems: 'flex-end' },
  barInfo: { color: colors.muted, fontSize: 11 },
  prompt: {
    width: '100%',
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  promptText: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  warn: { color: '#ff8a80', fontWeight: 'bold' },
  row: { flexDirection: 'row', gap: 8 },
  controls: { width: '100%', flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  result: { width: '100%', alignItems: 'center', gap: 8, paddingVertical: 8 },
  resultTitle: { color: colors.accent, fontSize: 32, fontWeight: 'bold' },
  resultReason: { color: colors.text, fontSize: 14 },
  menuBack: {
    flex: 1,
    backgroundColor: 'rgba(10,6,4,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: { width: 260, gap: 10 },
  menuTitle: { color: colors.text, fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 },
});
