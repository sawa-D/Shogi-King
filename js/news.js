'use strict';
/* =====================================================================
   アップデートのお知らせ
   - 本番に反映するときに、いちばん上に新しいお知らせを書き足し、APP_VERSION を上げる
   - アップデート後、最初にタイトル画面を開いたときに1回だけポップアップで出る
   ===================================================================== */
const APP_VERSION = '1.3.0';

const NEWS = [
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

// NEWS_SEEN_KEY：ポップアップを見たバージョン  NEWS_LIST_KEY：お知らせ一覧を開いたバージョン（赤い点を消す）
const NEWS_SEEN_KEY = 'shogiking.newsSeen', NEWS_LIST_KEY = 'shogiking.newsListSeen';
const lsGet = k => { try { return localStorage.getItem(k); } catch(e){ return APP_VERSION; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };
function markNewsSeen(){ lsSet(NEWS_SEEN_KEY, APP_VERSION); }
const hasUnreadNews = () => lsGet(NEWS_SEEN_KEY) !== APP_VERSION;        // ポップアップを出すか
const hasNewsDot = () => lsGet(NEWS_LIST_KEY) !== APP_VERSION;           // お知らせボタンに赤い点を出すか

// はじめて遊ぶ人には「アップデートのお知らせ」は出さない（既読にしておく）
(function(){
  try {
    if(localStorage.getItem(NEWS_SEEN_KEY) !== null) return;
    const returning = Object.keys(localStorage).some(k => k.startsWith('shogiking.'));
    if(!returning){ markNewsSeen(); lsSet(NEWS_LIST_KEY, APP_VERSION); }
  } catch(e){}
})();

function newsHtml(n){
  return `<div class="news-item">
    <div class="news-head"><span class="news-ver">v${n.version}</span><span class="news-date">${n.date.replace(/-/g,'/')}</span></div>
    <h3>${n.title}</h3>
    <ul>${n.items.map(i => `<li>${i}</li>`).join('')}</ul>
  </div>`;
}
// アップデート後の最初の1回だけ出すポップアップ
// 見出しと右上の×は固定で、中身だけスクロールする
function newsFrame(title, body, foot){
  return `<div class="news-top"><h2>${title}</h2><button class="x" id="nwX" aria-label="閉じる">×</button></div>
    <div class="news-body"><div class="news">${body}</div>${foot || ''}</div>`;
}
function showNewsPopup(){
  showOverlay(newsFrame('アップデートのお知らせ', newsHtml(NEWS[0]),
    '<button class="link" id="nwAll">過去のお知らせを見る</button>'), 'news-box');
  markNewsSeen();
  $('#nwX').onclick = showTitle;
  $('#nwAll').onclick = showNewsList;
}
// これまでのお知らせの一覧
function showNewsList(){
  markNewsSeen(); lsSet(NEWS_LIST_KEY, APP_VERSION);
  showOverlay(newsFrame('お知らせ', NEWS.map(newsHtml).join('')), 'news-box');
  $('#nwX').onclick = showTitle;
}
