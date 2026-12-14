/* =====================================================================
   Shogi King オンライン対戦サーバー（Cloudflare Workers + Durable Objects + D1）
   - ルームコード（6桁の数字）ごとに Room（Durable Object）が1つできる
   - Room がルールエンジン（js/engine.js）で審判をし、各プレイヤーには
     見せてよい情報だけ（Engine.viewFor）を WebSocket で送る
   - 持ち時間：1ターン30秒＋各自の持ち時間5分（js/config.js の TURN_SEC・BANK_SEC）
   - 切断：60秒以内に戻らなければ負け（どちらもアラームで判定）
   - ランダムマッチ：Lobby（Durable Object が1つだけ）で相手を探し、見つかったらルームを作って案内する。
     15〜20秒たっても相手がいなければ、サーバーの CPU（bot）が相手になる
   - ランダムマッチの結果はレート（accounts.js）に反映する。ルームコードの対戦はレートに関係しない
   ===================================================================== */
import { DurableObject } from 'cloudflare:workers';
import Engine from '../../js/engine.js';
import Cpu from '../../js/cpu.js';
import {
  register, userFromToken, tokenFromRequest, profile, ranking, deleteUser, recordResult, pickBotName,
  RANK_MIN_GAMES, RANK_ACTIVE_DAYS,
} from './accounts.js';

const DISCONNECT_MS = 60 * 1000;        // 切断してから負けになるまで
const ROOM_TTL_MS = 30 * 60 * 1000;     // 使われていないルームを片付けるまで
const MATCH_JOIN_MS = 20 * 1000;        // ランダムマッチで組んだ相手が、この時間内にルームへ来なければ取り消す
const BOT_WAIT_MIN_MS = 15 * 1000;      // ランダムマッチで、bot が相手になるまでの待ち時間（15〜20秒）
const BOT_WAIT_RANGE_MS = 5 * 1000;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const randomInt = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const between = (min, max) => min + randomInt(max - min + 1);

// 新しいルームを作って、ルームコードを返す（作れなければ null）
//   options … ランダムマッチ用の設定（ふつうのルームでは空）
async function createRoom(env, options = {}) {
  for (let i = 0; i < 10; i++) {
    const code = String(100000 + randomInt(900000));
    const room = env.ROOMS.get(env.ROOMS.idFromName(code));
    const res = await room.fetch(`https://room/init?code=${code}`, { method: 'POST', body: JSON.stringify(options) });
    if (res.status === 200) return code;
  }
  return null;
}

/* ---------- 入口 ---------- */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (path === '/' || path === '/health') return json({ ok: true, name: 'shogi-king-server' });

    // ルームを作る → 6桁のルームコードを返す
    if (path === '/rooms' && req.method === 'POST') {
      const code = await createRoom(env);
      if (code) return json({ code });
      return json({ error: 'ルームを作れませんでした。もう一度お試しください' }, 503);
    }

    // ルームに WebSocket でつなぐ
    const m = path.match(/^\/rooms\/(\d{6})\/ws$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket で接続してください' }, 426);
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    }

    // ---- ここから下は、ランダムマッチ・ランキング用（データベース D1 を使う） ----
    try {
      // ニックネームを登録する → ID と合言葉（トークン）を返す
      if (path === '/users' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const res = await register(env, body.name);
        return res.error ? json(res, 400) : json(res);
      }

      // 自分の成績（GET）／アカウントの削除（DELETE）
      if (path === '/me') {
        const user = await userFromToken(env, tokenFromRequest(req));
        if (!user) return json({ error: 'アカウントが見つかりません', code: 'auth' }, 401);
        if (req.method === 'DELETE') { await deleteUser(env, user); return json({ ok: true }); }
        return json(await profile(env, user));
      }

      // ランキング（上位5人。合言葉が付いていれば自分の成績も）
      if (path === '/ranking') {
        const user = await userFromToken(env, tokenFromRequest(req));
        return json({
          top: await ranking(env, 5),
          me: user ? await profile(env, user) : null,
          rules: { minGames: RANK_MIN_GAMES, activeDays: RANK_ACTIVE_DAYS },
        });
      }

      // ランダムマッチの待合室に WebSocket でつなぐ
      if (path === '/match/ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket で接続してください' }, 426);
        return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(req);
      }
    } catch (e) {
      return json({ error: 'サーバーでエラーが起きました。しばらくしてからお試しください' }, 500);
    }
    return json({ error: 'not found' }, 404);
  },
};

/* ---------- ランダムマッチの待合室（Lobby） ----------
   待っている人は、WebSocket の「付箋」（attachment）に { uid, name, rating, since, deadline } を持つ
   - 2人そろったら、すぐにランダムマッチ用のルームを作って、2人に { t:'matched', code } を送る
   - deadline（15〜20秒後）を過ぎても相手がいなければ、bot が相手のルームを作って案内する */
export class Lobby extends DurableObject {
  async fetch(req) {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t !== 'find') return;
    const user = await userFromToken(this.env, m.token);
    if (!user) {
      ws.send(JSON.stringify({ t: 'error', code: 'auth', message: 'アカウントが見つかりません。登録し直してください' }));
      ws.close(4006, 'auth');
      return;
    }
    // 同じ人の古い接続（別の端末・二重押し）は閉じる
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws && (other.deserializeAttachment() || {}).uid === user.id) { try { other.close(4000, 'replaced'); } catch (e) {} }
    }
    const now = Date.now();
    // テスト用に待ち時間を縮められる（wrangler dev --var BOT_WAIT_MS:2000）
    const wait = Number(this.env.BOT_WAIT_MS) || BOT_WAIT_MIN_MS + randomInt(BOT_WAIT_RANGE_MS);
    ws.serializeAttachment({ uid: user.id, name: user.name, rating: user.rating, since: now, deadline: now + wait });
    ws.send(JSON.stringify({ t: 'searching' }));
    await this.pair();
  }

  // 待っている人（まだ案内していない人）の一覧（待ち始めた順）
  waiting() {
    return this.ctx.getWebSockets()
      .map(ws => ({ ws, a: ws.deserializeAttachment() || {} }))
      .filter(x => x.a.uid && !x.a.matched)
      .sort((x, y) => x.a.since - y.a.since);
  }

  // ルームへ案内する
  send(x, code) {
    x.ws.serializeAttachment({ ...x.a, matched: true });
    try { x.ws.send(JSON.stringify({ t: 'matched', code })); x.ws.close(1000, 'matched'); } catch (e) {}
  }

  async pair() {
    let list = this.waiting();
    while (list.length >= 2) {
      const [a, b] = list;
      const code = await createRoom(this.env, {
        ranked: true,
        seats: [{ id: a.a.uid, name: a.a.name, rating: a.a.rating }, { id: b.a.uid, name: b.a.name, rating: b.a.rating }],
      });
      if (!code) break;
      this.send(a, code); this.send(b, code);
      list = this.waiting();
    }
    await this.schedule();
  }

  async schedule() {
    const deadlines = this.waiting().map(x => x.a.deadline);
    if (deadlines.length) await this.ctx.storage.setAlarm(Math.min(...deadlines));
    else await this.ctx.storage.deleteAlarm();
  }

  // 待ち時間を過ぎた人には、bot を相手にしたルームを用意する
  async alarm() {
    const now = Date.now();
    for (const x of this.waiting()) {
      if (x.a.deadline > now) continue;
      const botRating = x.a.rating + between(-60, 60);   // 自分と近いレートの相手に見せる
      const code = await createRoom(this.env, {
        ranked: true,
        seats: [{ id: x.a.uid, name: x.a.name, rating: x.a.rating }, { bot: true, name: await pickBotName(this.env, x.a.name), rating: botRating }],
      });
      if (code) this.send(x, code);
    }
    await this.pair();
  }

  async webSocketClose() { await this.schedule(); }
  async webSocketError() { await this.schedule(); }
}

/* ---------- ルーム ----------
   保存する内容（this.room）
   { code, status:'waiting'|'playing'|'over', createdAt, expiresAt,
     players:[{ pid, name, deck, connected, discAt, joined?, bot?, rating?, id? }],
     game: エンジンの state（持ち時間 state.clock を含む）, rematch:[bool,bool], seq,
     ranked?: true（ランダムマッチ）, result?: { deltas, ratings }（レートの増減）, botAt?: bot が次に指す時刻 } */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = undefined;
    // テスト用に時間を短くできる（wrangler dev --var TURN_MS:3000 --var BANK_MS:4000 など）。本番は config.js の値
    this.turnMs = Number(env.TURN_MS) || Engine.CONFIG.TURN_SEC * 1000;
    this.bankMs = Number(env.BANK_MS) || Engine.CONFIG.BANK_SEC * 1000;
    this.disconnectMs = Number(env.DISCONNECT_MS) || DISCONNECT_MS;
    this.botSpeed = Number(env.BOT_SPEED) || 1;   // テスト用：bot の考える時間を縮める（0.1 なら 10 倍速）
    this.matchJoinMs = Number(env.MATCH_JOIN_MS) || MATCH_JOIN_MS;
  }
  async load() {
    if (this.room === undefined) this.room = (await this.ctx.storage.get('room')) || null;
    return this.room;
  }
  async save() { await this.ctx.storage.put('room', this.room); }

  async fetch(req) {
    const url = new URL(req.url);
    await this.load();

    if (url.pathname === '/init') {
      if (this.room) return new Response('exists', { status: 409 });
      const opt = await req.json().catch(() => ({}));
      this.room = { code: url.searchParams.get('code'), status: 'waiting', createdAt: Date.now(), expiresAt: null,
                    players: [], game: null, rematch: [false, false], seq: 0 };
      if (opt.ranked) {
        // ランダムマッチ：席はあらかじめ決まっている（bot の席は最初から「来ている」ことにする）
        this.room.ranked = true;
        this.room.players = opt.seats.map(s => s.bot
          ? { pid: 'bot', name: s.name, rating: s.rating, bot: true, deck: Engine.CONFIG.DECK, connected: true, joined: true, discAt: null }
          : { pid: null, id: s.id, name: s.name, rating: s.rating, deck: null, connected: false, joined: false, discAt: null });
      }
      await this.save(); await this.schedule();
      return new Response('ok');
    }

    // WebSocket の受け付け（休止しても接続が切れない Hibernation API を使う）
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.room) {
      server.send(JSON.stringify({ t: 'error', code: 'notfound', message: 'ルームが見つかりません。コードを確かめてください' }));
      server.close(4004, 'not found');
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ----- メッセージ ----- */
  async webSocketMessage(ws, raw) {
    await this.load();
    if (!this.room) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'hello') return this.room.ranked ? this.onHelloRanked(ws, m) : this.onHello(ws, m);
    const a = ws.deserializeAttachment() || {};
    if (a.seat === undefined || a.replaced) return this.sendError(ws, '接続をやり直してください');
    switch (m.t) {
      case 'ping':    ws.send(JSON.stringify({ t: 'pong', now: Date.now() })); return;
      case 'action':  return this.onAction(ws, a.seat, m.action);
      case 'resign':  return this.onResign(a.seat);
      case 'rematch': return this.onRematch(a.seat);
      case 'leave':   return this.onLeave(ws, a.seat);
    }
  }

  // 名前・端末ID・デッキを受け取って席に着かせる（再接続も同じ）
  async onHello(ws, m) {
    const r = this.room;
    const pid = String(m.pid || '').slice(0, 64);
    const name = String(m.name || '').trim().slice(0, 12) || '名無し';
    if (!pid) return this.sendError(ws, '端末IDがありません');
    let seat = r.players.findIndex(p => p.pid === pid);
    if (seat < 0) {
      if (r.players.length >= 2 || r.status !== 'waiting') {
        this.sendError(ws, 'このルームは満員です', 'full'); ws.close(4003, 'full'); return;
      }
      const errs = Engine.deckErrors(m.deck);
      if (errs.length) { this.sendError(ws, `デッキが正しくありません：${errs[0]}`, 'deck'); ws.close(4005, 'deck'); return; }
      r.players.push({ pid, name, deck: m.deck, connected: true, discAt: null });
      seat = r.players.length - 1;
    } else {
      Object.assign(r.players[seat], { name, connected: true, discAt: null });
    }
    this.takeSeat(ws, seat);
    let events = [];
    if (r.status === 'waiting' && r.players.length === 2) events = this.startGame();
    await this.commit(events);
  }

  // ランダムマッチ：合言葉（トークン）で本人を確かめてから、決まっている席に着かせる
  async onHelloRanked(ws, m) {
    const r = this.room;
    const user = await userFromToken(this.env, m.token);
    const seat = user ? r.players.findIndex(p => !p.bot && p.id === user.id) : -1;
    if (seat < 0) { this.sendError(ws, 'このルームには入れません', 'full'); ws.close(4003, 'full'); return; }
    const pl = r.players[seat];
    if (!pl.joined) {
      const errs = Engine.deckErrors(m.deck);
      if (errs.length) { this.sendError(ws, `デッキが正しくありません：${errs[0]}`, 'deck'); ws.close(4005, 'deck'); return; }
      Object.assign(pl, { deck: m.deck, joined: true });
    }
    Object.assign(pl, { pid: String(m.pid || '').slice(0, 64), connected: true, discAt: null });
    this.takeSeat(ws, seat);
    let events = [];
    if (r.status === 'waiting' && r.players.every(p => p.joined)) events = this.startGame();
    await this.commit(events);
  }

  // この接続を seat 番の席にする。同じ席の古い接続は閉じる（再接続したとき）
  takeSeat(ws, seat) {
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws) continue;
      const oa = other.deserializeAttachment() || {};
      if (oa.seat === seat) { other.serializeAttachment({ ...oa, replaced: true }); try { other.close(4000, 'replaced'); } catch (e) {} }
    }
    ws.serializeAttachment({ seat });
  }

  startGame() {
    const r = this.room;
    const { state, events } = Engine.createGame({
      decks: [r.players[0].deck, r.players[1].deck], first: randomInt(2), seed: randomInt(2 ** 32),
      now: Date.now(), turnMs: this.turnMs, bankMs: this.bankMs,
    });
    Object.assign(r, { game: state, status: 'playing', rematch: [false, false], expiresAt: null, botAt: null });
    return events;
  }
  endGame() {
    Object.assign(this.room, { status: 'over', expiresAt: Date.now() + ROOM_TTL_MS, botAt: null });
  }

  // 状態が変わったあとの共通の片付け：レートの記録 → 保存 → bot の予定 → アラーム → 全員に送る
  async commit(events) {
    const r = this.room;
    if (r.ranked && r.status === 'over' && !r.result && r.game && r.game.over) {
      try {
        r.result = await recordResult(this.env, r.players, r.game.winner, r.game.reason);
      } catch (e) {
        r.result = { error: true };   // 記録に失敗しても、対局の結果は表示する
      }
    }
    this.planBot();
    await this.save(); await this.schedule();
    this.broadcast(events);
  }

  async onAction(ws, seat, action) {
    const r = this.room;
    if (r.status !== 'playing') return this.sendError(ws, '対局中ではありません');
    if (!action || typeof action !== 'object' || action.type === 'resign') return this.sendError(ws, '不正な操作です');
    const now = Date.now();
    // アラームより先に操作が届いても、時間切れなら負けを確定させる
    if (Engine.isTimeUp(r.game, now)) {
      const ev = Engine.forfeit(r.game, r.game.cur, 'timeout').events;
      this.endGame(); await this.commit(ev); return;
    }
    const res = Engine.apply(r.game, { ...action, p: seat }, now);
    if (!res.ok) return this.sendError(ws, res.error);
    if (r.game.over) this.endGame();
    await this.commit(res.events);
  }
  async onResign(seat) {
    const r = this.room;
    if (r.status !== 'playing') return;
    const res = Engine.apply(r.game, { type: 'resign', p: seat });
    this.endGame();
    await this.commit(res.events);
  }
  async onRematch(seat) {
    const r = this.room;
    if (r.status !== 'over' || r.ranked) return;   // ランダムマッチでは再戦しない（もう一度さがしてもらう）
    r.rematch[seat] = true;
    let events = [];
    if (r.rematch[0] && r.rematch[1] && r.players.every(p => p.connected)) events = this.startGame();
    await this.commit(events);
  }
  // 自分から抜ける：対局中なら降参、待機中なら席を空ける
  async onLeave(ws, seat) {
    const r = this.room;
    ws.serializeAttachment({ seat, replaced: true });
    if (r.status === 'playing') return this.onResign(seat);
    if (r.status === 'waiting' && !r.ranked) { r.players.splice(seat, 1); await this.save(); }
    else { r.players[seat].connected = false; r.rematch[seat] = false; await this.save(); this.broadcast([]); }
    try { ws.close(1000, 'leave'); } catch (e) {}
  }

  /* ----- bot（ランダムマッチで相手がいなかったとき） -----
     人が考えているように見せるため、1つの操作ごとに少し間をあける。ターンの最初は長めに考える */
  planBot() {
    const r = this.room;
    const seat = r.players.findIndex(p => p.bot);
    if (seat < 0 || r.status !== 'playing' || r.game.over || r.game.cur !== seat) { r.botAt = null; return; }
    if (r.botAt) return;
    const fresh = !r.game.moved && r.lastBotTurn !== r.game.turn;   // このターンの最初の操作か
    const wait = fresh ? between(1800, 4500) : between(700, 1800);
    r.botAt = Date.now() + Math.round(wait * this.botSpeed);
  }
  async botStep() {
    const r = this.room;
    const seat = r.players.findIndex(p => p.bot);
    r.botAt = null;
    if (seat < 0 || r.status !== 'playing' || r.game.over || r.game.cur !== seat) return this.commit([]);
    r.lastBotTurn = r.game.turn;
    const action = Cpu.nextAction(structuredClone(r.game), seat);
    let res = Engine.apply(r.game, { ...action, p: seat }, Date.now());
    if (!res.ok) res = Engine.apply(r.game, { type: 'endTurn', p: seat }, Date.now());   // 念のため（ふつうは起きない）
    if (!res.ok) res = { events: Engine.forfeit(r.game, seat, 'resign').events };
    if (r.game.over) this.endGame();
    await this.commit(res.events);
  }

  /* ----- 切断 ----- */
  async webSocketClose(ws) { await this.onSocketGone(ws); }
  async webSocketError(ws) { await this.onSocketGone(ws); }
  async onSocketGone(ws) {
    await this.load();
    if (!this.room) return;
    const a = ws.deserializeAttachment() || {};
    if (a.seat === undefined || a.replaced) return;
    const live = this.ctx.getWebSockets().some(o => {
      if (o === ws) return false;
      const oa = o.deserializeAttachment() || {};
      return oa.seat === a.seat && !oa.replaced;
    });
    if (live) return;
    const pl = this.room.players[a.seat]; if (!pl) return;
    pl.connected = false; pl.discAt = Date.now();
    await this.save(); await this.schedule();
    this.broadcast([]);
  }

  /* ----- 時間の判定（アラーム） ----- */
  async schedule() {
    const r = this.room;
    if (!r) { await this.ctx.storage.deleteAlarm(); return; }
    const times = [];
    if (r.status === 'playing') {
      times.push(Engine.timeUpAt(r.game));
      for (const p of r.players) if (!p.connected && p.discAt) times.push(p.discAt + this.disconnectMs);
      if (r.botAt) times.push(r.botAt);
    } else if (r.status === 'waiting') times.push(r.createdAt + (r.ranked ? this.matchJoinMs : ROOM_TTL_MS));
    else if (r.status === 'over') times.push(r.expiresAt);
    const next = Math.min(...times.filter(Number.isFinite));
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
    else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    await this.load();
    const r = this.room; if (!r) return;
    const now = Date.now();
    if (r.status === 'playing') {
      let events = [];
      r.players.forEach((p, seat) => {
        if (!r.game.over && !p.connected && p.discAt && now >= p.discAt + this.disconnectMs) events = Engine.forfeit(r.game, seat, 'disconnect').events;
      });
      if (!r.game.over && Engine.isTimeUp(r.game, now)) events = Engine.forfeit(r.game, r.game.cur, 'timeout').events;
      if (r.game.over) { this.endGame(); await this.commit(events); return; }
      if (r.botAt && now >= r.botAt) return this.botStep();
      await this.schedule();
      return;
    }
    // ランダムマッチで、相手が時間内に来なかった → 取り消して、来ていた人にはさがし直してもらう
    if (r.status === 'waiting' && r.ranked && now >= r.createdAt + this.matchJoinMs) {
      return this.close('nomatch', '相手が来なかったため、さがし直します');
    }
    const expired = (r.status === 'waiting' && now >= r.createdAt + ROOM_TTL_MS) || (r.status === 'over' && now >= r.expiresAt);
    if (expired) return this.close(undefined, 'ルームの有効期限が切れました');
    await this.schedule();
  }
  async close(code, message) {
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(JSON.stringify({ t: 'closed', code, message })); ws.close(4001, 'expired'); } catch (e) {}
    }
    await this.ctx.storage.deleteAll();
    this.room = null;
  }

  /* ----- 送信 ----- */
  sendError(ws, message, code) { try { ws.send(JSON.stringify({ t: 'error', message, code })); } catch (e) {} }
  summary(seat) {
    const r = this.room;
    const s = {
      code: r.code, status: r.status, you: seat, rematch: r.rematch,
      disconnectLimitMs: this.disconnectMs,
      // bot も、ふつうの人と同じように見せる（つながっている・名前・レート）
      players: r.players.map(p => ({ name: p.name, connected: p.connected, discAt: p.discAt })),
    };
    if (r.ranked) {
      s.ranked = true;
      s.ratings = r.players.map(p => p.rating);
      if (r.result && !r.result.error) {
        // bot の席のレートの増減は記録しないが、相手から見て不自然にならないよう、反対の値を見せる
        s.result = {
          deltas: r.result.deltas.map((d, i) => (d === null ? -r.result.deltas[1 - i] : d)),
          ratings: r.result.ratings.map((v, i) => (v === null ? r.players[i].rating - r.result.deltas[1 - i] : v)),
        };
      }
    }
    return s;
  }
  broadcast(events) {
    const r = this.room;
    r.seq = (r.seq || 0) + 1;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.seat === undefined || a.replaced) continue;
      const msg = { t: 'state', seq: r.seq, now: Date.now(), room: this.summary(a.seat),
                    view: r.game ? Engine.viewFor(r.game, a.seat) : null, events };
      try { ws.send(JSON.stringify(msg)); } catch (e) {}
    }
  }
}
