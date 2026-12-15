// アップデートのお知らせ（アプリ版）
// - アプリを更新するときに、いちばん上に新しいお知らせを書き足す（その version が今の版になる）
// - アップデート後、最初にタイトル画面を開いたときに1回だけポップアップで出る
// - お知らせの一覧を開くまで、タイトルの「お知らせ」ボタンに赤い点が付く
// - Web 版とスマホアプリ版で共通（どちらもこのコードから作る）。版番号は app.json の version とそろえる
import AsyncStorage from '@react-native-async-storage/async-storage';

export const NEWS = [
  { version: '2.1.0', date: '2026-12-15', title: 'デザインを一新', items: [
    '画面のデザインを「墨と朱」に変えました。明るい紙に、墨の黒と朱の赤で描いています',
    'タイトル画面に、ニックネームと今のレートを表示するようにしました',
    'Myデッキを作り直しました。カードを押すと、説明と駒の動ける範囲が出ます',
    'Myデッキで、駒と指令を左右にめくって切り替えたり、マナの多い順に並べ替えたりできます',
    '「ルームコードで対戦」を「ルームマッチ」に変えて、画面を分かりやすくしました',
    'iPhone で駒を動かす音が鳴らないことがある不具合を直しました',
  ]},
  { version: '2.0.0', date: '2026-12-14', title: 'リニューアル', items: [
    '画面を新しく作り直しました（スマホアプリ版と同じ画面です）',
    'ランダムマッチを追加。ニックネームを登録すると、だれかとすぐに対戦できます',
    'ランダムマッチの勝ち負けでレートが変わり、上位の人はランキングに載ります',
    '駒を動かすと、元のマスから滑るように動きます',
    '2人対戦（1台を交代で使う遊び方）は終了しました',
    'Myデッキ・音の設定はそのまま引き継がれます',
  ]},
  { version: '1.3.0', date: '2026-11-29', title: '「激化」のシステム追加', items: [
    '相手の陣に王以外の駒が入ったまま次の自分のターンを迎えると「激化」。マナの上限が4になります',
    '激化中だけ使えるカード「総攻撃」「死神」、相手が激化中だけ使えるカード「背水」「迎撃」を追加',
    'カードのマナの色で使える条件がわかるように（赤＝激化中だけ、緑＝相手が激化中だけ）',
    '落雷・突風・死神などの効果に演出を追加',
    '激化すると盤面が赤くなり、BGMが切り替わります',
  ]},
  { version: '1.2.0', date: '2026-11-24', title: '対局のテンポ改善', items: [
    '毎ターン必ず駒を1つ動かすルールに。動かすと自動でターン終了します',
    '持ち時間を「1ターン30秒＋全体で5分」に変更',
    '自分の番になると「YOUR TURN」と表示されます',
  ]},
  { version: '1.1.0', date: '2026-11-23', title: 'オンライン対戦の追加', items: [
    'ルームコードで友達とオンライン対戦ができるように',
    '新カード「伏兵」「縛兵」「砲兵」「龍化」などを追加',
    '香車・角行・飛車の動きを「2マス先まで」に変更',
  ]},
  { version: '1.0.0', date: '2026-11-22', title: '公開', items: [
    'CPU対戦・2人対戦・Myデッキで遊べます',
  ]},
];
export const APP_VERSION = NEWS[0].version;   // いちばん上のお知らせの版＝今の版

const KEY_SEEN = 'shogiking.newsSeen';       // ポップアップを見た版
const KEY_LIST = 'shogiking.newsListSeen';   // お知らせの一覧を開いた版（赤い点を消す）

// アプリの起動時に1回呼ぶ
// はじめて遊ぶ人には「アップデートのお知らせ」は出さない（既読にしておく）
export async function initNews() {
  if ((await AsyncStorage.getItem(KEY_SEEN)) !== null) return;
  const keys = await AsyncStorage.getAllKeys();   // 保存してあるデータの名前の一覧
  const returning = keys.some(k => k.startsWith('shogiking.'));   // 前に遊んだことがある人か
  if (!returning) await AsyncStorage.multiSet([[KEY_SEEN, APP_VERSION], [KEY_LIST, APP_VERSION]]);
}

export const hasUnreadNews = async () => (await AsyncStorage.getItem(KEY_SEEN)) !== APP_VERSION;   // ポップアップを出すか
export const hasNewsDot = async () => (await AsyncStorage.getItem(KEY_LIST)) !== APP_VERSION;     // 赤い点を出すか
export const markNewsSeen = () => AsyncStorage.setItem(KEY_SEEN, APP_VERSION);
export const markNewsListSeen = () => AsyncStorage.multiSet([[KEY_SEEN, APP_VERSION], [KEY_LIST, APP_VERSION]]);
