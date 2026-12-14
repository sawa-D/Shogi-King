// ランダムマッチ・レート・ランキング・アカウントの動作確認
// 使い方：server フォルダで
//   npx wrangler dev --var BOT_WAIT_MS:2000 --var BOT_SPEED:0.05 --var MATCH_JOIN_MS:3000
// を起動してから  node tests/ranked-test.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const E = require('../js/engine.js');
const Cpu = require('../js/cpu.js');
const S = 'http://127.0.0.1:8787';
const WS = 'ws://127.0.0.1:8787';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (label, cond) => { console.log((cond ? 'OK  ' : 'NG  ') + label); if (!cond) process.exitCode = 1; };
const uniq = () => Math.random().toString(36).slice(2, 7);

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(S + path, {
    method, body: body && JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  return { status: res.status, data: await res.json() };
}

// 待合室で相手を探す → ルームコードを返す
function find(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS}/match/ws`);
    const msgs = [];
    ws.onopen = () => ws.send(JSON.stringify({ t: 'find', token }));
    ws.onmessage = e => { const m = JSON.parse(e.data); msgs.push(m); if (m.t === 'matched') resolve({ code: m.code, msgs }); if (m.t === 'error') resolve({ error: m, msgs }); };
    ws.onerror = reject;
  });
}

// ルームにつないで、CPU の頭脳で最後まで指す
function player(code, acc) {
  const c = { last: null, errors: [], closed: null };
  c.open = () => new Promise(res => {
    c.ws = new WebSocket(`${WS}/rooms/${code}/ws`);
    c.ws.onopen = () => { c.ws.send(JSON.stringify({ t: 'hello', pid: 'p-' + acc.id, name: acc.name, deck: E.CONFIG.DECK, token: acc.token })); res(); };
    c.ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'state') { c.last = m; c.act(); }
      if (m.t === 'error') c.errors.push(m.message);
      if (m.t === 'closed') c.closedMsg = m;
    };
    c.ws.onclose = e => { c.closed = e.code; };
  });
  c.act = () => {
    const v = c.last && c.last.view;
    if (!v || v.over || v.cur !== c.last.room.you) return;
    const seq = c.last.seq;
    setTimeout(() => { if (c.last.seq === seq) c.ws.send(JSON.stringify({ t: 'action', action: Cpu.nextAction(v, v.cur) })); }, 20);
  };
  c.waitOver = async (ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { if (c.last && c.last.view && c.last.view.over && c.last.room.result) return true; await sleep(100); } return false; };
  return c;
}

// 1) 登録
const nameA = 'あきら' + uniq(), nameB = 'ぼたん' + uniq();
const A = (await api('/users', { method: 'POST', body: { name: nameA } })).data;
const B = (await api('/users', { method: 'POST', body: { name: nameB } })).data;
ok('登録できる（ID と合言葉が届く）', A.id && A.token && A.rating === 1500);
ok('同じ名前は登録できない', (await api('/users', { method: 'POST', body: { name: nameA } })).status === 400);
ok('カタカナ・全角の違いでも同じ名前扱い', (await api('/users', { method: 'POST', body: { name: nameA.replace('あきら', 'アキラ') } })).data.error === 'この名前はすでに使われています');
ok('NG ワードは登録できない', (await api('/users', { method: 'POST', body: { name: 'しね' + uniq() } })).status === 400);
ok('自分の成績が見られる', (await api('/me', { token: A.token })).data.name === nameA);
ok('合言葉が違うと見られない', (await api('/me', { token: A.id + '.' + '0'.repeat(48) })).status === 401);

// 2) 2人でランダムマッチ
{
  const [fa, fb] = await Promise.all([find(A.token), (async () => { await sleep(300); return find(B.token); })()]);
  ok('2人とも同じルームに案内される', fa.code && fa.code === fb.code);
  const pa = player(fa.code, A), pb = player(fb.code, B);
  await pa.open(); await pb.open();
  await sleep(500);
  ok('対局が始まる', pa.last && pa.last.room.status === 'playing' && pa.last.room.ranked);
  ok('相手のレートが見える', pa.last.room.ratings.length === 2);
  ok('最後まで指せる', await pa.waitOver());
  const r = pa.last.room.result, w = pa.last.view.winner;
  ok('勝った人はレートが上がり、負けた人は下がる', r.deltas[w] > 0 && r.deltas[1 - w] < 0);
  ok('人どうしは ±16 前後（同じレートのとき）', Math.abs(r.deltas[0]) === 16);
  const ma = (await api('/me', { token: A.token })).data;
  ok('対戦数とレートが保存される', ma.games === 1 && ma.rating === 1500 + r.deltas[pa.last.room.you]);
  pb.ws.send(JSON.stringify({ t: 'rematch' })); await sleep(300);
  ok('ランダムマッチでは再戦しない', pb.last.view.over);
  pa.ws.close(); pb.ws.close();
}

// 3) 1人だけ → bot が相手になる
{
  const t0 = Date.now();
  const f = await find(A.token);
  ok(`しばらく待つと bot のルームに案内される（${((Date.now() - t0) / 1000).toFixed(1)}秒）`, !!f.code);
  const p = player(f.code, A);
  await p.open(); await sleep(500);
  ok('すぐに対局が始まる', p.last && p.last.room.status === 'playing');
  const botName = p.last.room.players[1 - p.last.room.you].name;
  ok(`bot はふつうの名前で、つながっている（${botName}）`, botName && p.last.room.players[1 - p.last.room.you].connected);
  ok('bot との対局も最後まで進む', await p.waitOver());
  const r = p.last.room.result, me = p.last.room.you;
  ok(`bot 戦のレートの増減は小さい（${r.deltas[me]}）`, Math.abs(r.deltas[me]) <= 16);
  ok('相手（bot）の増減は反対の値に見える', r.deltas[1 - me] === -r.deltas[me]);
  p.ws.close();
}

// 4) 組んだ相手が来ない → 取り消し
{
  const C = (await api('/users', { method: 'POST', body: { name: 'こない' + uniq() } })).data;
  const [fa, fc] = await Promise.all([find(B.token), (async () => { await sleep(200); return find(C.token); })()]);
  const pb = player(fa.code, B);
  await pb.open();
  await sleep(4500);
  ok('相手が来ないと「さがし直し」の知らせが届く', pb.closedMsg && pb.closedMsg.code === 'nomatch');
  await api('/me', { method: 'DELETE', token: C.token });
}

// 5) ランキング（5戦以上で載る）
{
  for (let i = 0; i < 4; i++) {
    const f = await find(A.token);
    const p = player(f.code, A); await p.open(); await p.waitOver(); p.ws.close();
  }
  const rk = (await api('/ranking', { token: A.token })).data;
  ok(`5戦以上でランキングの対象になる（${rk.me.games}戦・${rk.me.rank}位）`, rk.me.games >= 5 && rk.me.rank >= 1);
  ok('上位5人が返る', Array.isArray(rk.top) && rk.top.length >= 1 && rk.top.length <= 5);
  ok('bot はランキングに載らない', rk.top.every(u => u.games >= 5));
  const rkB = (await api('/ranking', { token: B.token })).data;
  ok('5戦未満は順位なし・あと何戦か分かる', rkB.me.rank === null && rkB.me.needGames === 4);
}

// 6) アカウント削除
{
  ok('削除できる', (await api('/me', { method: 'DELETE', token: B.token })).data.ok);
  ok('削除したら成績は見られない', (await api('/me', { token: B.token })).status === 401);
  await api('/me', { method: 'DELETE', token: A.token });
}
process.exit();
