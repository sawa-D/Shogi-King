// オンライン対局の画面（ルームコードの対戦とランダムマッチで共通）
// 受け取るもの（props）
//   online      … useOnline の戻り値
//   resultExtra … 対局後に出すもの（ルーム対戦は「もう一度対戦する」、ランダムマッチは「もう一度さがす」）
import { Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import MatchView from './MatchView';
import { useNow } from './Clock';
import { confirmDialog } from './confirm';
import { colors } from './colors';

export default function OnlineMatch({ online, resultExtra }) {
  const { view: state, me, room } = online;

  // メニューの「降参する」「タイトルに戻る」
  // 画面を閉じると useOnline の片付けで leave が送られ、対局中ならサーバーが降参として扱う
  function resign() {
    confirmDialog('降参しますか？', 'あなたの負けになり、タイトルに戻ります', '降参する', () => router.back());
  }
  function toTitle() {
    if (state.over) { router.back(); return; }
    resign();
  }

  return (
    <MatchView
      state={state}
      me={me}
      names={online.names}
      ratings={room.ratings}
      input={online.input}
      events={online.events}
      clockOffset={online.offset}
      busy={online.pending}
      waitingText={`${online.names[1 - me]}の番です`}
      notice={<NetNotice online={online} />}
      onTitle={toTitle}
      onResign={resign}
      resultExtra={resultExtra}
    />
  );
}

// 通信の様子（自分の接続が切れた／相手の接続が切れた）
// 相手の残り秒数を数えるため、この部品だけ 0.25秒ごとに描き直す
function NetNotice({ online }) {
  const { view: state, me, room } = online;
  const opp = room.players[1 - me];
  const oppGone = !state.over && opp && !opp.connected && opp.discAt;
  const now = useNow(online.offset, !!oppGone);
  let text = null;
  if (!state.over && !online.netOk) text = '接続が切れました。つなぎ直しています…';
  else if (oppGone) {
    const left = Math.max(0, Math.ceil((opp.discAt + room.disconnectLimitMs - now) / 1000));
    text = `相手の接続が切れました。再接続を待っています（あと${left}秒で相手の負け）`;
  }
  if (!text) return null;
  return <Text style={styles.notice}>{text}</Text>;
}

const styles = StyleSheet.create({
  notice: { color: colors.red, fontSize: 12, textAlign: 'center' },
});
