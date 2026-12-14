// 対局画面の中身（CPU 戦とオンライン対戦で共通）
// 受け取るもの（props）
//   state, me, names … 対局の状態・自分の席・2人の名前
//   input            … useInput の戻り値（タップの係）
//   events           … useEvents の戻り値（記録・演出の係）
//   now              … 持ち時間を出すときの「今」（オンラインだけ。CPU 戦では渡さない）
//   status           … 上に出す一言を差し替えたいとき（「相手の接続が切れました」など）
//   topRight         … 右上に置くボタン
//   overPanel        … 対局が終わったときに下に出すもの（「もう一度」ボタンなど）
//   busy             … true なら「送信中…」（オンラインで、サーバーの返事を待っている間）
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Board from './Board';
import Hand from './Hand';
import Log from './Log';
import Button from './Button';
import { ClockText } from './Clock';
import { colors } from './colors';

export default function MatchView({ state, me, names, input, events, now, status, topRight, overPanel, busy }) {
  const opp = 1 - me;
  const mine = state.players[me];
  const { sel } = input;

  // 上に出す一言
  let line = status;
  if (!line) {
    if (state.over) line = state.winner === me ? 'あなたの勝ち！' : 'あなたの負け…';
    else if (state.cur === me) line = state.phase === 'reap' ? '死神：破壊する駒を選んでください' : 'あなたの番';
    else line = `${names[opp]}が考え中…`;
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* 相手の情報と、右上のボタン */}
      <View style={styles.top}>
        <View style={styles.topBar}>
          <PlayerBar label={names[opp]} player={state.players[opp]} active={!state.over && state.cur === opp}
            clock={now !== undefined && <ClockText state={state} p={opp} now={now} />} />
        </View>
        {topRight}
      </View>

      <Text style={[styles.status, state.over && styles.statusOver]}>{line}</Text>

      <Log lines={events.log} />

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

      {/* 自分の情報と手札 */}
      <PlayerBar label={`${names[me]}${names[me] === 'あなた' ? '' : '（あなた）'}`} player={mine} active={!state.over && state.cur === me}
        clock={now !== undefined && <ClockText state={state} p={me} now={now} />} />
      <Hand
        cards={mine.hand}
        mana={mine.mana}
        selectedId={sel && sel.type === 'card' ? sel.cardId : null}
        onCardPress={input.onCardPress}
      />

      <Text style={styles.message}>{busy ? '送信中…' : input.message}</Text>

      {/* 条件 && 部品 … 条件が true のときだけ表示する */}
      {sel && sel.confirm && <Button label="使う" onPress={input.confirmCommand} />}
      {input.canPass && <Button label="パス（動かせる駒がない）" onPress={input.pass} />}
      {state.over && overPanel}
    </SafeAreaView>
  );
}

// プレイヤー1人分の情報（マナ・手札・山札の枚数・持ち時間）
// オンラインでは相手の手札・山札の中身は届かず、枚数（handCount・deckCount）だけが届く
function PlayerBar({ label, player, active, clock }) {
  const mana = '◆'.repeat(player.mana) + '◇'.repeat(Math.max(0, player.maxMana - player.mana));
  const hand = player.handCount ?? player.hand.length;   // ?? … 左が null/undefined のときだけ右を使う
  const deck = player.deckCount ?? player.deck.length;
  return (
    <View style={[styles.bar, active && styles.barActive]}>
      <Text style={styles.barName} numberOfLines={1}>{label}{player.gekika ? '（激化）' : ''}</Text>
      <Text style={styles.barMana}>{mana}</Text>
      <View style={styles.barRight}>
        {clock || null}
        <Text style={styles.barInfo}>手札 {hand}　山札 {deck}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // 画面いっぱいに広げる
    backgroundColor: colors.bg,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  top: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBar: {
    flex: 1, // 右上のボタン以外の幅をすべて使う
  },
  status: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  statusOver: {
    fontSize: 24,
  },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 左・真ん中・右に散らす
    backgroundColor: colors.panel,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  barActive: {
    borderColor: colors.accent,   // 手番の人のバーを金色のふちで目立たせる
  },
  barName: { color: colors.text, fontWeight: 'bold', flexShrink: 1 },
  barMana: { color: colors.accent, fontSize: 16, letterSpacing: 2 },
  barRight: { alignItems: 'flex-end' },
  barInfo: { color: colors.muted, fontSize: 12 },
  message: {
    color: colors.text,
    fontSize: 14,
    minHeight: 40,
    textAlign: 'center',
  },
});
