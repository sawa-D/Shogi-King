// アップデートのお知らせ（アプリ版）
// - アプリを更新するときに、いちばん上に新しいお知らせを書き足す（その version が今の版になる）
// - アップデート後、最初にタイトル画面を開いたときに1回だけポップアップで出る
// - お知らせの一覧を開くまで、タイトルの「お知らせ」ボタンに赤い点が付く
// - Web 版（js/news.js）とは別。アプリは App Store の版番号で、Web 版とは別に数えるため
import AsyncStorage from '@react-native-async-storage/async-storage';

export const NEWS = [
  { version: '1.0.0', date: '2026-12-14', title: 'アプリ版の公開', items: [
    'CPU対戦・ランダムマッチ・ルームコードでの対戦・Myデッキで遊べます',
    'ランダムマッチの勝ち負けでレートが変わり、上位の人はランキングに載ります',
    'オンライン対戦では、ブラウザ版（Web版）で遊んでいる人とも対戦できます',
    '駒を選んだときや駒を取ったとき、スマホが振動します',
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
