/* =====================================================================
   アカウント・ニックネーム・レート・ランキング（Cloudflare D1 を使う）
   - D1 … Cloudflare の SQLite データベース。wrangler.jsonc の d1_databases で env.DB につながる
   - 表（テーブル）は、はじめて使うときに自動で作る（ensureSchema）
   - ログインの代わりに、登録したときにサーバーが「ID と合言葉（トークン）」を発行し、スマホに保存してもらう
     サーバーには合言葉そのものではなく、ハッシュ（元に戻せない変換をした値）だけを保存する
   ===================================================================== */

export const START_RATING = 1500;
export const RANK_MIN_GAMES = 5;       // ランキングに載るのに必要な対戦数
export const RANK_ACTIVE_DAYS = 30;    // この日数のあいだに対戦していないと、ランキングから外れる
const K_HUMAN = 32;                    // レートの変わりやすさ（人どうし）
const K_BOT = 16;                      // bot が相手のときは半分

/* ---------- 表を作る ---------- */
let schemaReady = false;
export async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      token_hash TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT ${START_RATING},
      games INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      last_played_at INTEGER
    )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS users_rating ON users(rating)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      p0 TEXT, p1 TEXT,
      bot INTEGER NOT NULL DEFAULT 0,
      winner INTEGER, reason TEXT,
      d0 INTEGER, d1 INTEGER
    )`),
  ]);
  schemaReady = true;
}

/* ---------- ニックネーム ---------- */
// bot が使う名前（登録されている名前とかぶらないものを、その都度選ぶ：pickBotName）
const BOT_NAMES = [
  'たける', 'ゆうき', 'そら', 'まさ', 'ぽんた', 'あおい', 'りく', 'しゅん', 'なな', 'こうへい',
  'みお', 'ゆう', 'カズ', 'はると', 'さくら', 'もも', 'けんた', 'ひな', 'だいち', 'つばさ',
  'Hiro', 'Ken', 'Taku', 'ryo', 'yuto', 'mika', 'sho', 'Nao', 'kei', 'Jun',
];
const RESERVED = ['cpu', 'bot', 'ぼっと', 'うんえい', '運営', 'admin', 'かんりしゃ', '管理者', 'ななし', '名無し', 'あいて', '相手', 'あなた', 'shogiking'];
// 使えない言葉（名前のどこかに入っていたら断る）。よくあるものだけ。必要に応じて足していく
// 短すぎる言葉は、ふつうの名前（「かすみ」「なごみ」など）まで断ってしまうので入れない
const NG_WORDS = [
  'しね', '死ね', 'ころす', '殺す', 'ころせ', 'きえろ',
  'ちんこ', 'ちんぽ', 'まんこ', 'せっくす', 'えっち', 'おっぱい', 'れいぷ', 'ふぁっく',
  'fuck', 'shit', 'bitch', 'dick', 'pussy', 'sex', 'porn', 'nigger', 'nigga', 'rape',
  'がいじ', 'きちがい', 'ばか', 'あほ',
];

// 比べるための形にそろえる：全角/半角をそろえ（NFKC）、小文字にし、カタカナをひらがなにし、空白を消す
export function nameKey(name) {
  return String(name).normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}
const NG_KEYS = NG_WORDS.map(nameKey);
const RESERVED_KEYS = new Set(RESERVED.map(nameKey));

// 名前を確かめる。問題があれば理由（文字）を、なければ null を返す
export function checkName(raw) {
  const name = String(raw || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!name) return { error: '名前を入れてください' };
  if ([...name].length > 12) return { error: '名前は12文字までです' };
  if (!/^[\p{L}\p{N}ー・_\-. ]+$/u.test(name)) return { error: '名前に使えない記号が入っています' };
  const key = nameKey(name);
  if (RESERVED_KEYS.has(key)) return { error: 'この名前は使えません' };
  if (NG_KEYS.some(w => key.includes(w))) return { error: 'この名前は使えません' };
  return { name, key };
}

// bot の名前を選ぶ：登録されている名前と、対戦相手の名前を避ける
export async function pickBotName(env, avoidName) {
  await ensureSchema(env);
  const avoid = nameKey(avoidName || '');
  const list = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  for (const name of list) {
    const key = nameKey(name);
    if (key === avoid) continue;
    const used = await env.DB.prepare('SELECT 1 FROM users WHERE name_key = ?').bind(key).first();
    if (!used) return name;
  }
  return 'ゲスト' + Math.floor(1000 + Math.random() * 9000);
}

/* ---------- 合言葉（トークン） ---------- */
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const randomHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

// トークンは「ID.合言葉」の形。ID で探して、合言葉のハッシュが一致するか確かめる
export async function userFromToken(env, token) {
  const m = String(token || '').match(/^([0-9a-f]{16})\.([0-9a-f]{48})$/);
  if (!m) return null;
  await ensureSchema(env);
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(m[1]).first();
  if (!user || user.token_hash !== (await sha256(m[2]))) return null;
  return user;
}
export const tokenFromRequest = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');

/* ---------- 登録・削除 ---------- */
export async function register(env, rawName) {
  const c = checkName(rawName);
  if (c.error) return { error: c.error };
  await ensureSchema(env);
  const id = randomHex(8);
  const secret = randomHex(24);
  try {
    await env.DB.prepare('INSERT INTO users (id, name, name_key, token_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, c.name, c.key, await sha256(secret), Date.now()).run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) return { error: 'この名前はすでに使われています' };
    throw e;
  }
  return { id, token: `${id}.${secret}`, name: c.name, rating: START_RATING };
}

export async function deleteUser(env, user) {
  await env.DB.batch([
    env.DB.prepare('UPDATE matches SET p0 = NULL WHERE p0 = ?').bind(user.id),
    env.DB.prepare('UPDATE matches SET p1 = NULL WHERE p1 = ?').bind(user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
}

/* ---------- ランキング ---------- */
const activeSince = () => Date.now() - RANK_ACTIVE_DAYS * 24 * 60 * 60 * 1000;
const eligible = u => u.games >= RANK_MIN_GAMES && (u.last_played_at || 0) >= activeSince();

// 自分の成績と順位（ランキングに載る条件を満たしていなければ rank は null）
export async function profile(env, user) {
  let rank = null;
  if (eligible(user)) {
    const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE games >= ? AND last_played_at >= ? AND rating > ?')
      .bind(RANK_MIN_GAMES, activeSince(), user.rating).first();
    rank = r.n + 1;
  }
  return {
    id: user.id, name: user.name, rating: user.rating, games: user.games, wins: user.wins,
    rank, needGames: Math.max(0, RANK_MIN_GAMES - user.games),
  };
}

export async function ranking(env, limit = 5) {
  await ensureSchema(env);
  const { results } = await env.DB.prepare(
    'SELECT name, rating, games, wins FROM users WHERE games >= ? AND last_played_at >= ? ORDER BY rating DESC, games DESC LIMIT ?'
  ).bind(RANK_MIN_GAMES, activeSince(), limit).all();
  // 同じレートなら同じ順位にする
  let rank = 0, prev = null;
  return results.map((u, i) => { if (u.rating !== prev) { rank = i + 1; prev = u.rating; } return { rank, ...u }; });
}

/* ---------- レート（Elo レーティング） ---------- */
// 勝つ見込み（0〜1）。相手とのレート差が 400 あると、見込みは約 10 倍違う
const expected = (mine, theirs) => 1 / (1 + 10 ** ((theirs - mine) / 400));
const delta = (mine, theirs, score, k) => Math.round(k * (score - expected(mine, theirs)));

// 対局の結果をデータベースに書く。players … [{ id?, rating, bot? }, …]、winner … 勝った席
// 戻り値：{ deltas:[席0の増減, 席1の増減], ratings:[対局後のレート, …] }（bot の席は null）
export async function recordResult(env, players, winner, reason) {
  await ensureSchema(env);
  const hasBot = players.some(p => p.bot);
  const k = hasBot ? K_BOT : K_HUMAN;
  const now = Date.now();
  const deltas = players.map((p, seat) => (p.bot ? null : delta(p.rating, players[1 - seat].rating, seat === winner ? 1 : 0, k)));
  const stmts = [];
  players.forEach((p, seat) => {
    if (p.bot) return;
    stmts.push(env.DB.prepare('UPDATE users SET rating = rating + ?, games = games + 1, wins = wins + ?, last_played_at = ? WHERE id = ?')
      .bind(deltas[seat], seat === winner ? 1 : 0, now, p.id));
  });
  stmts.push(env.DB.prepare('INSERT INTO matches (at, p0, p1, bot, winner, reason, d0, d1) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, players[0].bot ? null : players[0].id, players[1].bot ? null : players[1].id, hasBot ? 1 : 0, winner, reason, deltas[0], deltas[1]));
  await env.DB.batch(stmts);
  return { deltas, ratings: players.map((p, seat) => (p.bot ? null : p.rating + deltas[seat])) };
}
