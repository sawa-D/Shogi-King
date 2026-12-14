// データをスマホに保存する仕組み
// AsyncStorage … アプリを閉じても消えない、文字の保存場所（Web 版の localStorage にあたる）
// 読み書きに少し時間がかかるので、関数には async を付け、使う側は await で「終わるまで待つ」
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Engine, CONFIG } from './game';

const KEY_DECK = 'shogiking.mydeck.v1';   // Web 版と同じ名前・同じ形式

// 保存形式：{ version:1, name:'Myデッキ', cards:{ fu:6, kin:2, ... }, updatedAt:'日時' }
export async function loadMyDeck() {
  try {
    const raw = await AsyncStorage.getItem(KEY_DECK);   // 保存されていなければ null
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d.cards !== 'object') return null;
    return d;
  } catch (e) {
    return null;   // 読めなかったら「保存されていない」と同じ扱い
  }
}

export async function saveMyDeck(name, cards) {
  const clean = {};
  for (const [k, n] of Object.entries(cards)) if (n > 0) clean[k] = n;   // 0枚のカードは書かない
  const d = { version: 1, name: name || 'Myデッキ', cards: clean, updatedAt: new Date().toISOString() };
  try {
    await AsyncStorage.setItem(KEY_DECK, JSON.stringify(d));
    return true;
  } catch (e) {
    return false;
  }
}

// 対局で使うデッキ：ルールに合った Myデッキがあればそれ、なければ標準デッキ
export async function loadPlayDeck() {
  const my = await loadMyDeck();
  if (my && Engine.deckErrors(my.cards).length === 0) return { name: my.name, cards: my.cards };
  return { name: '標準デッキ', cards: CONFIG.DECK };
}
