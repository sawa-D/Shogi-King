'use strict';
/* =====================================================================
   効果の演出（落雷・突風・死神など）
   - エンジンが返したイベントを見て、盤面の上に短いアニメーションを重ねる
   - 演出は画面の飾りだけで、ルールには一切関係しない
   - 盤面を描き直したあとにマスの位置を測ってから出す
   ===================================================================== */
const FX_REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

function fxLayer(){
  let el = $('#fxLayer');
  if(!el){ el = document.createElement('div'); el.id = 'fxLayer'; document.body.appendChild(el); }
  return el;
}
// マス (r,c) の画面上の位置と大きさ
function cellBox(r, c){
  const el = document.querySelector(`#board .cell[data-r="${r}"][data-c="${c}"]`);
  if(!el) return null;
  const b = el.getBoundingClientRect();
  return { x: b.left, y: b.top, w: b.width, h: b.height, cx: b.left + b.width/2, cy: b.top + b.height/2 };
}
// 要素を置いて、アニメーションが終わったら消す
function fxSpawn(html, style, keyframes, opts){
  const el = document.createElement('div');
  el.className = 'fx';
  el.innerHTML = html || '';
  Object.assign(el.style, style);
  fxLayer().appendChild(el);
  const dur = FX_REDUCED ? 250 : (opts && opts.duration) || 700;
  const anim = el.animate(FX_REDUCED ? [{opacity:1},{opacity:0}] : keyframes, { duration: dur, easing: 'ease-out', fill: 'forwards', delay: (opts && opts.delay) || 0 });
  anim.onfinish = () => el.remove();
  return el;
}
const px = n => `${Math.round(n)}px`;

/* ---------- 部品 ---------- */
// 消える駒の残像（壊された駒が一瞬残って消える）
function fxGhost(box, type, enemy, kind){
  const html = `<div class="fx-piece${enemy ? ' enemy' : ''}">${CARDS[type] ? CARDS[type].short : ''}</div>`;
  const frames = kind === 'rise'
    ? [{opacity:1, transform:'translateY(0) scale(1)'}, {opacity:0, transform:'translateY(-40%) scale(.7)'}]
    : [{opacity:1, transform:'scale(1) rotate(0)'}, {opacity:1, transform:'scale(1.08) rotate(-4deg)', offset:.25},
       {opacity:0, transform:'scale(.4) rotate(12deg)'}];
  fxSpawn(html, { left:px(box.x), top:px(box.y), width:px(box.w), height:px(box.h) }, frames, { duration: 650 });
}
// 衝撃の輪と飛び散る粒
function fxBurst(box, color, size){
  const s = (size || 1.6) * box.w;
  fxSpawn('', { left:px(box.cx - s/2), top:px(box.cy - s/2), width:px(s), height:px(s), borderRadius:'50%', border:`3px solid ${color}` },
    [{opacity:.95, transform:'scale(.2)'}, {opacity:0, transform:'scale(1)'}], { duration: 550 });
  for(let i=0;i<8;i++){
    const a = i * Math.PI/4 + Math.random()*.4, d = box.w * (0.55 + Math.random()*.3), r = box.w * 0.09;
    fxSpawn('', { left:px(box.cx - r), top:px(box.cy - r), width:px(r*2), height:px(r*2), borderRadius:'50%', background: color },
      [{opacity:1, transform:'translate(0,0) scale(1)'}, {opacity:0, transform:`translate(${px(Math.cos(a)*d)},${px(Math.sin(a)*d)}) scale(.3)`}], { duration: 600 });
  }
}
// 画面を少し揺らす
function fxShake(strength){
  if(FX_REDUCED) return;
  const s = strength || 4;
  $('#board').animate([{transform:'translate(0,0)'},{transform:`translate(${s}px,${-s/2}px)`},{transform:`translate(${-s}px,${s/2}px)`},
    {transform:`translate(${s/2}px,0)`},{transform:'translate(0,0)'}], { duration: 300 });
}
// 使った指令の名前を、盤面の上の方に少しだけ出す
function fxCardName(key, p){
  const b = $('#board').getBoundingClientRect(), d = CARDS[key];
  const el = fxSpawn(`<span>【${d.name}】</span>`, { left:px(b.left), width:px(b.width), top:px(b.top + b.height*0.08) },
    [{opacity:0, transform:'translateY(8px)'}, {opacity:1, transform:'translateY(0)', offset:.15}, {opacity:1, offset:.75}, {opacity:0, transform:'translateY(-6px)'}],
    { duration: 1100 });
  el.classList.add('fx-name', d.requires === 'self' ? 'req-self' : d.requires === 'opp' ? 'req-opp' : 'normal');
}

/* ---------- 効果ごとの演出 ---------- */
const FX = {
  // 落雷：空から稲妻が落ちて、駒が砕ける
  lightning(at, type, enemy){
    const box = cellBox(at.r, at.c); if(!box) return;
    const top = $('#board').getBoundingClientRect().top - box.h * 0.6, h = box.cy - top, w = box.w;
    const pts = [[.5,0],[.3,.3],[.62,.38],[.34,.7],[.6,.75],[.5,1]].map(([x,y]) => `${x*w},${y*h}`).join(' ');
    const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="rgba(255,230,90,.55)" stroke-width="12" stroke-linejoin="round"/>
      <polyline points="${pts}" fill="none" stroke="#fffbe0" stroke-width="4" stroke-linejoin="round"/></svg>`;
    fxSpawn(svg, { left:px(box.x), top:px(top), width:px(w), height:px(h) },
      [{opacity:0},{opacity:1, offset:.1},{opacity:.3, offset:.3},{opacity:1, offset:.45},{opacity:0}], { duration: 600 });
    fxSpawn('', { left:'0', top:'0', width:'100vw', height:'100vh', background:'#fff8c8' },
      [{opacity:0},{opacity:.35, offset:.15},{opacity:0}], { duration: 450 });
    setTimeout(() => { fxGhost(box, type, enemy); fxBurst(box, '#ffe35a', 1.8); fxShake(5); }, FX_REDUCED ? 0 : 180);
  },
  // 突風：横に吹き抜ける風の筋
  wind(moves){
    for(const mv of moves){
      const a = cellBox(mv.to.r, mv.to.c), b = cellBox(mv.from.r, mv.from.c); if(!a || !b) continue;
      const dir = Math.sign(a.cx - b.cx) || -1, left = Math.min(a.x, b.x) - a.w*0.5, width = a.w*3;
      for(let i=0;i<4;i++){
        const y = b.y + b.h*(0.2 + i*0.2), len = a.w*(0.6 + Math.random()*0.5);
        fxSpawn('', { left:px(dir < 0 ? left + width - len : left), top:px(y), width:px(len), height:'3px', borderRadius:'3px',
                      background:'linear-gradient(90deg, rgba(220,245,255,0), rgba(220,245,255,.95), rgba(220,245,255,0))' },
          [{opacity:0, transform:'translateX(0)'}, {opacity:1, offset:.3}, {opacity:0, transform:`translateX(${px(dir*(width-len))})`}],
          { duration: 650, delay: i*60 });
      }
      // 駒がスッと横に流れる
      const piece = document.querySelector(`#board .cell[data-r="${mv.to.r}"][data-c="${mv.to.c}"] .piece`);
      if(piece && !FX_REDUCED) piece.animate([{transform:`translateX(${px(b.cx - a.cx)}) ${piece.classList.contains('enemy') ? 'rotate(180deg)' : ''}`},
        {transform:`translateX(0) ${piece.classList.contains('enemy') ? 'rotate(180deg)' : ''}`}], { duration: 420, easing:'cubic-bezier(.2,.8,.3,1)' });
    }
  },
  // 迎撃：照準が絞られて撃ち抜く
  reticle(at, type, enemy){
    const box = cellBox(at.r, at.c); if(!box) return;
    const s = box.w * 1.1;
    fxSpawn(`<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="38" fill="none" stroke="#5fd08f" stroke-width="5"/>
      <path d="M50 2v22M50 76v22M2 50h22M76 50h22" stroke="#5fd08f" stroke-width="5"/></svg>`,
      { left:px(box.cx - s/2), top:px(box.cy - s/2), width:px(s), height:px(s) },
      [{opacity:0, transform:'scale(2) rotate(-90deg)'}, {opacity:1, transform:'scale(1) rotate(0)', offset:.5}, {opacity:1, offset:.7}, {opacity:0, transform:'scale(.8)'}],
      { duration: 650 });
    setTimeout(() => { fxGhost(box, type, enemy); fxBurst(box, '#5fd08f', 1.5); fxShake(3); }, FX_REDUCED ? 0 : 330);
  },
  // 死神：大鎌が斜めに切り裂く
  slash(at, type, enemy){
    const box = cellBox(at.r, at.c); if(!box) return;
    const s = box.w * 1.5;
    fxSpawn('', { left:px(box.cx - s/2), top:px(box.cy - 3), width:px(s), height:'6px', borderRadius:'6px',
                  background:'linear-gradient(90deg, rgba(150,80,220,0), #d8b6ff, rgba(150,80,220,0))', boxShadow:'0 0 12px #8a3cff' },
      [{opacity:0, transform:'rotate(-35deg) scaleX(0)'}, {opacity:1, transform:'rotate(-35deg) scaleX(1)', offset:.4}, {opacity:0, transform:'rotate(-35deg) scaleX(1.1)'}],
      { duration: 550 });
    fxSpawn('', { left:px(box.x), top:px(box.y), width:px(box.w), height:px(box.h), background:'radial-gradient(circle, rgba(40,0,60,.7), rgba(40,0,60,0) 70%)' },
      [{opacity:0},{opacity:1, offset:.4},{opacity:0}], { duration: 700 });
    setTimeout(() => { fxGhost(box, type, enemy); fxBurst(box, '#b07cff', 1.4); }, FX_REDUCED ? 0 : 200);
  },
  // 撤退：煙に包まれて手札へ戻る
  smoke(at, type){
    const box = cellBox(at.r, at.c); if(!box) return;
    fxGhost(box, type, false, 'rise');
    for(let i=0;i<5;i++){
      const r = box.w * (0.25 + Math.random()*0.15), x = box.x + box.w*(0.2 + Math.random()*0.6), y = box.y + box.h*(0.5 + Math.random()*0.3);
      fxSpawn('', { left:px(x - r), top:px(y - r), width:px(r*2), height:px(r*2), borderRadius:'50%', background:'rgba(210,200,190,.55)' },
        [{opacity:.9, transform:'translateY(0) scale(.6)'}, {opacity:0, transform:`translateY(${px(-box.h*0.7)}) scale(1.4)`}], { duration: 750, delay: i*50 });
    }
  },
  // 龍化：赤い光があふれる
  dragon(at){
    const box = cellBox(at.r, at.c); if(!box) return;
    const s = box.w * 2.2;
    fxSpawn('', { left:px(box.cx - s/2), top:px(box.cy - s/2), width:px(s), height:px(s), borderRadius:'50%',
                  background:'radial-gradient(circle, rgba(255,90,60,.8), rgba(255,90,60,0) 65%)' },
      [{opacity:0, transform:'scale(.3)'}, {opacity:1, transform:'scale(1)', offset:.4}, {opacity:0, transform:'scale(1.2)'}], { duration: 800 });
    fxBurst(box, '#ff5a3c', 1.6);
    const piece = document.querySelector(`#board .cell[data-r="${at.r}"][data-c="${at.c}"] .piece`);
    if(piece && !FX_REDUCED){ const rot = piece.classList.contains('enemy') ? ' rotate(180deg)' : '';
      piece.animate([{transform:'scale(1)'+rot},{transform:'scale(1.3)'+rot, offset:.4},{transform:'scale(1)'+rot}], { duration: 600 }); }
  },
  // 総攻撃：全軍が一斉に前へ
  charge(moves){
    moves.forEach((mv, i) => {
      const a = cellBox(mv.to.r, mv.to.c), b = cellBox(mv.from.r, mv.from.c); if(!a || !b) return;
      const piece = document.querySelector(`#board .cell[data-r="${mv.to.r}"][data-c="${mv.to.c}"] .piece`);
      if(piece && !FX_REDUCED){ const rot = piece.classList.contains('enemy') ? ' rotate(180deg)' : '';
        piece.animate([{transform:`translateY(${px(b.cy - a.cy)})`+rot},{transform:'translateY(0)'+rot}], { duration: 380, delay: i*40, easing:'cubic-bezier(.2,.8,.3,1)', fill:'backwards' }); }
      fxSpawn('', { left:px(b.x + b.w*0.2), top:px(b.y + b.h*0.3), width:px(b.w*0.6), height:px(b.h*0.6), borderRadius:'50%', background:'rgba(255,170,80,.45)' },
        [{opacity:.9, transform:'scale(.5)'}, {opacity:0, transform:'scale(1.5)'}], { duration: 500, delay: i*40 });
    });
    fxShake(4);
  },
  // 砲兵：歩兵が弧を描いて飛んでいく
  cannon(from, to, captured){
    const a = cellBox(from.r, from.c), b = cellBox(to.r, to.c); if(!a || !b) return;
    const s = a.w * 0.35, dx = b.cx - a.cx, dy = b.cy - a.cy;
    const el = fxSpawn('', { left:px(a.cx - s/2), top:px(a.cy - s/2), width:px(s), height:px(s), borderRadius:'50%', background:'#ffb347', boxShadow:'0 0 10px #ff8c1a' },
      [{transform:'translate(0,0) scale(1)'}, {transform:`translate(${px(dx/2)},${px(dy/2 - a.h*0.8)}) scale(1.3)`, offset:.5}, {transform:`translate(${px(dx)},${px(dy)}) scale(1)`, opacity:1}],
      { duration: 450 });
    setTimeout(() => { if(captured){ fxBurst(b, '#ff8c1a', 1.9); fxShake(5); } else fxBurst(b, '#ffd28a', 1); }, FX_REDUCED ? 0 : 430);
  },
  // ふつうに駒を取ったとき
  capture(to){ const b = cellBox(to.r, to.c); if(b) fxBurst(b, '#ffcf6b', 1.3); },
};

// イベントの一覧を見て演出を出す（盤面を描き直したあとで実行する）
function playEffects(events){
  if(!events || !events.length) return;
  setTimeout(() => {
    if(!st) return;
    const v = viewer();
    for(const ev of events){
      const enemyOf = p => p !== v;   // その持ち主の駒が、見ている人にとって相手の駒か
      if(ev.type === 'command'){
        fxCardName(ev.card, ev.p);
        if(ev.card === 'rakurai' && ev.at) FX.lightning(ev.at, ev.piece, enemyOf(1-ev.p));
        if(ev.card === 'geigeki' && ev.at) FX.reticle(ev.at, ev.piece, enemyOf(1-ev.p));
        if(ev.card === 'tettai'  && ev.at) FX.smoke(ev.at, ev.piece);
        if(ev.card === 'ryuka'   && ev.at) FX.dragon(ev.at);
        if(ev.card === 'toppu'   && ev.moves) FX.wind(ev.moves);
        if(ev.card === 'soukougeki' && ev.moves) FX.charge(ev.moves);
      }
      if(ev.type === 'reap' && ev.at) FX.slash(ev.at, ev.piece, enemyOf(1-ev.p));
      if(ev.type === 'launch') FX.cannon(ev.from, ev.to, ev.captured);
      if(ev.type === 'move' && ev.captured) FX.capture(ev.to);
    }
  }, 0);
}
