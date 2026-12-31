{
'use strict';
const PARTS = window.PARTS, M = PARTS.meta;
const cv = document.getElementById('scene'), ctx = cv.getContext('2d');
const noteEl = document.getElementById('note');
const hud = document.getElementById('hud'), hud2 = document.getElementById('hud2');
const fastB = document.getElementById('fast'), stopB = document.getElementById('stop'), againB = document.getElementById('again');
const letterEl = document.getElementById('letter'), letterBg = document.getElementById('letterBg'), readB = document.getElementById('readL'), closeB = document.getElementById('closeL');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const atlas = new Image();
let atlasReady = false;
atlas.onload = () => { atlasReady = true; };
atlas.src = 'parts.webp';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const R2 = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let dpr = 1, W = 0, H = 0, S = 0.4, HZ = 0, GY = 0, PH = 0;
function mk(w, h, q = dpr) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * q)); c.height = Math.max(1, Math.ceil(h * q));
  const x = c.getContext('2d'); x.scale(q, q); c.w = w; c.h = h; return [c, x];
}

const NIGHT = '#0e1640';
function tint(c, col, a) {
  const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); if ('filter' in x) x.filter = 'none';
  x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.restore(); return c;
}
function glowSprite(rgb, r) {
  const [c, x] = mk(r * 2, r * 2, 2), g = x.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.12, `rgba(${rgb},.95)`); g.addColorStop(0.38, `rgba(${rgb},.32)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); return c;
}
const GLOW = { gold: glowSprite('255,206,120', 32), pink: glowSprite('255,150,190', 32), warm: glowSprite('255,236,190', 32), fly: glowSprite('214,255,150', 32) };

/* ---------------- puppet rigs (units = pixels of the original sheets) ---------------- */
const legD = (k, sy, shoe, flip) => {
  const m = M['d_leg' + k];
  return { th: 'd_thigh' + k, tp: m.pin, ko: [m.knee[0] - m.pin[0], (m.knee[1] - m.pin[1]) * sy], sh: 'd_shin' + k,
    sp: [m.knee[0], m.knee[1] - m.shinTop], an: [0, (m.shinBottom - m.knee[1]) * sy - 24], sho: shoe, spv: [70, 22],
    flip, heel: [64, 44], toe: [-58, 40], pad: 40, tsy: sy, ssy: sy, pin: true };
};
const GUY = {
  legs: {
    F: { th: 'g_thigh1', tp: [60, 22], ko: [0, 202], sh: 'g_shin1', sp: [50, 22], an: [0, 198], sho: 'g_shoe1', spv: [112, 38], heel: [28, 52], toe: [-104, 47], pad: 44, tsy: 1, ssy: 1 },
    N: { th: 'g_thigh2', tp: [64, 22], ko: [6, 203], sh: 'g_shin2', sp: [52, 22], an: [0, 198], sho: 'g_shoe2', spv: [116, 40], heel: [28, 52], toe: [-106, 47], pad: 44, tsy: 1, ssy: 1 }
  },
  hipF: [-12, 0], hipN: [12, 0],
  torso: { n: 'g_torso', pv: [108, 248], at: [0, 2], sx: 0.72 },
  shF: [-61, -184], shN: [63, -184],
  arms: {
    F: { ua: 'g_ua1', up: [28, 23], el: [0, 106], fa: 'g_fa3', fp: [36, 17], hand: [16, 192] },
    N: { ua: 'g_ua2', up: [25, 24], el: [2, 108], fa: 'g_fa1', fp: [29, 22], hand: [11, 185] }
  },
  neck: [-4, -212],
  heads: { p: ['g_head_p', 90, 196, -1], h: ['g_head_h', 106, 206, 1], n: ['g_head_n', 119, 212, 1], s: ['g_head_s', 107, 205, 1] },
  marks: [-120, -330]
};
const DIYA = {
  legs: { F: legD(1, 1.2, 'd_shoe1', true), N: legD(2, 1.28, 'd_shoe2', true) },
  hipF: [-10, 0], hipN: [10, 0],
  torso: { n: 'd_torso', pv: [115, 150], at: [0, -80], sx: 0.74 },
  shF: [-69, -181], shN: [67, -184],
  arms: {
    F: { ua: 'd_ua1', up: [25, 25], el: [2, 107], fa: 'd_fa1', fp: [31, 22], hand: [2, 188] },
    N: { ua: 'd_ua2', up: [27, 24], el: [0, 108], fa: 'd_fa2', fp: [29, 22], hand: [2, 188] }
  },
  neck: [-2, -208],
  heads: { p: ['d_head_p', 78, 205, -1], h: ['d_head_h', 90, 212, 1], n: ['d_head_n', 68, 198, 1], s: ['d_head_s', 87, 214, 1] },
  dup: { n: 'd_dup', pv: [192, 8], at: [46, -196] },
  marks: [-115, -330]
};

function spr(n, px, py, sx = 1, sy = 1) {
  const r = PARTS.rects[n], p = PARTS.pad;
  if (sx !== 1 || sy !== 1) { ctx.save(); ctx.scale(sx, sy); ctx.drawImage(atlas, r[0], r[1], r[2], r[3], -px - p, -py - p, r[2], r[3]); ctx.restore(); }
  else ctx.drawImage(atlas, r[0], r[1], r[2], r[3], -px - p, -py - p, r[2], r[3]);
}
function legPts(L, hip, a) {
  const k = R2(L.ko[0], L.ko[1], a.h), kx = hip[0] + k[0], ky = hip[1] + k[1];
  const n = R2(L.an[0], L.an[1], a.h + a.k), ax = kx + n[0], ay = ky + n[1];
  const fa = a.h + a.k + a.f, he = R2(L.heel[0], L.heel[1], fa), to = R2(L.toe[0], L.toe[1], fa);
  return { ax, low: Math.max(ay + he[1], ay + to[1], ky + L.pad) };
}
function legAng(c, r, amp) {
  const h = (lerp(0.36, 0.62, r) * Math.sin(c) + lerp(0.02, 0.12, r)) * amp;
  const kb = (lerp(0.06, 0.28, r) + lerp(0.8, 1.55, r) * Math.pow(Math.max(0, Math.cos(c + lerp(0.3, 0.45, r))), 1.3)) * amp;
  const fw = (lerp(0.12, 0.3, r) * Math.sin(c) - 0.06 * r) * amp;
  return { h, k: -kb, f: fw - h + kb };
}
function armAng(c, r, amp) {
  return { s: lerp(0.32, 0.95, r) * Math.sin(c) * amp + lerp(0.05, 0.22, r), e: lerp(0.22, 1.4, r) + lerp(0.15, 0.3, r) * Math.max(0, Math.sin(c)) * amp };
}
function gaitPose(ph, r, amp) {
  const c = ph * TAU, lean = -lerp(0.03, 0.2, r) * amp;
  return { lN: legAng(c, r, amp), lF: legAng(c + Math.PI, r, amp), aN: armAng(c + Math.PI, r, amp), aF: armAng(c, r, amp),
    lean, lift: r * amp * 24 * Math.max(0, Math.sin(2 * c + 0.6)), headRot: 0.035 * Math.sin(2 * c) * amp - lean * 0.45 };
}
const mixL = (x, y, t) => ({ h: lerp(x.h, y.h, t), k: lerp(x.k, y.k, t), f: lerp(x.f, y.f, t) });
const mixA = (x, y, t) => ({ s: lerp(x.s, y.s, t), e: lerp(x.e, y.e, t) });
function mixPose(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  return { lN: mixL(a.lN, b.lN, t), lF: mixL(a.lF, b.lF, t), aN: mixA(a.aN, b.aN, t), aF: mixA(a.aF, b.aF, t),
    lean: lerp(a.lean, b.lean, t), lift: lerp(a.lift, b.lift, t), headRot: lerp(a.headRot, b.headRot, t) };
}
function strideTable(C) {
  return [0, 0.25, 0.5, 0.75, 1].map(r => {
    let tot = 0, prev = null, px = 0;
    for (let i = 0; i <= 240; i++) {
      const c = i / 240 * TAU;
      const a = legPts(C.legs.N, C.hipN, legAng(c, r, 1)), b = legPts(C.legs.F, C.hipF, legAng(c + Math.PI, r, 1));
      const g = a.low >= b.low ? a : b, id = g === a;
      if (prev === id && g.ax > px) tot += g.ax - px;
      prev = id; px = g.ax;
    }
    return tot;
  });
}
const strideAt = (tab, r) => { const i = Math.min(3, Math.floor(r * 4)), f = r * 4 - i; return lerp(tab[i], tab[i + 1], f); };

/* rose (drawn once, in rig units) */
const ROSE = (() => {
  const [c, x] = mk(130, 270, 2);
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = '#2f6b2c'; x.lineWidth = 9; x.beginPath(); x.moveTo(66, 262); x.quadraticCurveTo(58, 160, 64, 70); x.stroke();
  x.strokeStyle = '#4f9a3f'; x.lineWidth = 3; x.beginPath(); x.moveTo(63, 250); x.quadraticCurveTo(56, 160, 62, 80); x.stroke();
  const leaf = (lx, ly, a, s) => {
    x.save(); x.translate(lx, ly); x.rotate(a); x.scale(s, s);
    x.fillStyle = '#3f8a35'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(22, -20, 52, -4); x.quadraticCurveTo(24, 16, 0, 0); x.fill();
    x.fillStyle = '#6fbb52'; x.beginPath(); x.moveTo(4, -1); x.quadraticCurveTo(24, -15, 48, -4); x.quadraticCurveTo(26, -6, 4, -1); x.fill();
    x.restore();
  };
  leaf(60, 170, -0.5, 1); leaf(64, 128, Math.PI + 0.6, 0.85);
  x.fillStyle = '#3c8a34';
  for (const a of [-0.9, -0.3, 0.3, 0.9]) { x.save(); x.translate(64, 74); x.rotate(a); x.beginPath(); x.moveTo(-6, 0); x.quadraticCurveTo(0, 22, 6, 0); x.fill(); x.restore(); }
  const pet = (col, pts) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 6) x.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]); x.closePath(); x.fill(); };
  pet('#8f0f25', [30, 52, 18, 20, 44, 2, 64, 10, 86, 0, 112, 18, 98, 54, 90, 82, 40, 84, 30, 52]);
  pet('#c4162f', [34, 50, 30, 22, 52, 10, 66, 18, 84, 8, 104, 26, 94, 52, 86, 76, 44, 78, 34, 50]);
  pet('#e0263f', [44, 44, 42, 24, 60, 18, 72, 26, 86, 22, 92, 40, 84, 54, 74, 68, 50, 64, 44, 44]);
  pet('#b5132c', [52, 40, 56, 28, 70, 26, 76, 34, 82, 44, 72, 52, 64, 50, 56, 50, 50, 46, 52, 40]);
  x.strokeStyle = '#ff6d80'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(48, 36); x.quadraticCurveTo(62, 22, 80, 32); x.stroke();
  x.beginPath(); x.moveTo(38, 56); x.quadraticCurveTo(46, 70, 60, 72); x.stroke();
  x.strokeStyle = '#7a0c1f'; x.lineWidth = 2; x.beginPath(); x.arc(66, 40, 9, 0.4, 4.6); x.stroke();
  c.grip = [64, 176]; return c;
})();
function drawRose(scale = 0.8) { ctx.drawImage(ROSE, -ROSE.grip[0] * scale, -ROSE.grip[1] * scale, ROSE.w * scale, ROSE.h * scale); }

function drawMarks(t, x0, y0) {
  if (t < 0 || t > 1.6) return;
  const k = t < 0.18 ? ease(t / 0.18) * 1.15 : t < 0.3 ? lerp(1.15, 1, (t - 0.18) / 0.12) : 1, al = t > 1.2 ? 1 - (t - 1.2) / 0.4 : 1;
  ctx.save(); ctx.translate(x0, y0); ctx.scale(k, k); ctx.globalAlpha = al; ctx.lineCap = 'round';
  for (const a of [-2.55, -2.05, -1.6]) {
    const ax = Math.cos(a), ay = Math.sin(a);
    ctx.strokeStyle = 'rgba(60,40,25,.55)'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(ax * 34 + 3, ay * 34 + 4); ctx.lineTo(ax * 70 + 3, ay * 70 + 4); ctx.stroke();
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(ax * 34, ay * 34); ctx.lineTo(ax * 70, ay * 70); ctx.stroke();
  }
  ctx.restore();
}

function drawLeg(L, hip, a) {
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(a.h);
  ctx.save(); ctx.translate(L.ko[0], L.ko[1]); ctx.rotate(a.k);
  const shoe = () => { ctx.save(); ctx.translate(L.an[0], L.an[1]); ctx.rotate(a.f); if (L.flip) ctx.scale(-1, 1); spr(L.sho, L.spv[0], L.spv[1]); ctx.restore(); };
  if (L.flip) { shoe(); spr(L.sh, L.sp[0], L.sp[1], 1, L.ssy); } else { spr(L.sh, L.sp[0], L.sp[1], 1, L.ssy); shoe(); }
  ctx.restore();
  spr(L.th, L.tp[0], L.tp[1], 1, L.tsy);
  if (L.pin) { ctx.save(); ctx.translate(L.ko[0], L.ko[1]); spr('d_pin', M.d_pin.c[0], M.d_pin.c[1]); ctx.restore(); }
  ctx.restore();
}
function drawArm(C, k, a, lean, cb) {
  const A = C.arms[k], sh = k === 'F' ? C.shF : C.shN;
  ctx.save(); ctx.translate(sh[0], sh[1]); ctx.rotate(a.s); spr(A.ua, A.up[0], A.up[1]);
  ctx.translate(A.el[0], A.el[1]); ctx.rotate(a.e);
  if (cb) { ctx.save(); ctx.translate(A.hand[0], A.hand[1]); ctx.rotate(-(lean + a.s + a.e)); cb(); ctx.restore(); }
  spr(A.fa, A.fp[0], A.fp[1]);
  ctx.restore();
}
function midriff() {
  const g = ctx.createLinearGradient(-44, 0, 44, 0);
  g.addColorStop(0, '#f2b47c'); g.addColorStop(0.55, '#e59a5e'); g.addColorStop(1, '#c97c45');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-40, -96); ctx.quadraticCurveTo(-33, -62, -44, -22); ctx.lineTo(44, -22); ctx.quadraticCurveTo(31, -62, 38, -96); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,70,30,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-4, -50, 4, 0.3, 2.8); ctx.stroke();
}
function drawChar(C, st, sx, gy) {
  const P = st.pose;
  if (!P) return;
  const cF = legPts(C.legs.F, C.hipF, P.lF), cN = legPts(C.legs.N, C.hipN, P.lN);
  const hipY = -Math.max(cF.low, cN.low) - P.lift;
  // ground shadow
  ctx.save(); ctx.translate(sx, gy + 3 * S); const sh = clamp(1 - P.lift / 80, 0.6, 1);
  ctx.fillStyle = 'rgba(4,8,24,.34)'; ctx.beginPath(); ctx.ellipse(0, 0, 150 * S * sh, 20 * S * sh, 0, 0, TAU); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(sx, gy); ctx.scale(S * st.face, S); ctx.translate(0, hipY);
  const up = f => { ctx.save(); ctx.rotate(P.lean); f(); ctx.restore(); };
  if (C.dup) up(() => {
    const d = C.dup; ctx.save(); ctx.translate(d.at[0], d.at[1]); ctx.rotate(st.dupA); ctx.scale(-0.92, 0.92 * st.dupS); spr(d.n, d.pv[0], d.pv[1]); ctx.restore();
  });
  up(() => drawArm(C, 'F', P.aF, P.lean, st.cbF));
  if (C === DIYA) up(midriff);
  drawLeg(C.legs.F, C.hipF, P.lF);
  drawLeg(C.legs.N, C.hipN, P.lN);
  up(() => {
    const hd = C.heads[st.head];
    ctx.save(); ctx.translate(C.neck[0], C.neck[1]); ctx.rotate(P.headRot);
    { const m = ctx.getTransform(); st.hx = m.e / dpr; st.hy = m.f / dpr; }
    const pk = 1 + 0.12 * Math.sin(clamp(st.pop, 0, 1) * Math.PI); ctx.scale(pk, pk);
    if (hd[3] === 1) ctx.scale(-1, 1); spr(hd[0], hd[1], hd[2]); ctx.restore();
    const t = C.torso; ctx.save(); ctx.translate(t.at[0], t.at[1]); spr(t.n, t.pv[0], t.pv[1], t.sx, 1); ctx.restore();
    drawArm(C, 'N', P.aN, P.lean, st.cbN);
    ctx.save(); ctx.translate(C.neck[0], C.neck[1]); ctx.rotate(P.headRot); drawMarks(st.marks, C.marks[0], C.marks[1] + 212); ctx.restore();
  });
  ctx.restore();
}

/* ---------------- painted world ---------------- */
let L = {};
function wrapDraw(tw, x0, w, f) { f(x0); if (x0 - w < 0) f(x0 + tw); if (x0 + w > tw) f(x0 - tw); }
function tile(c, off, y) { const tw = c.w; let x = ((off % tw) + tw) % tw - tw; for (; x < W; x += tw) ctx.drawImage(c, x, y, c.w, c.h); }

function cloudSprite(w, h, R) {
  const [c, x] = mk(w, h * 1.5, Math.min(dpr, 1.5));
  const cx = w / 2, cy = h * 1.36, puffs = [];
  const n = 11 + Math.floor(R() * 7);
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, dome = 1 - u * u, r = h * (0.16 + 0.24 * dome) * (0.75 + R() * 0.45);
    puffs.push([cx + u * w * 0.38, cy - r * 0.5 - dome * h * 0.38 * (0.5 + R() * 0.5), r]);
  }
  for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; puffs.push([cx + u * w * 0.4, cy - h * 0.1, h * (0.12 + 0.06 * R())]); }
  x.beginPath(); x.rect(0, 0, w, cy); x.clip();
  x.beginPath(); for (const [px, py, r] of puffs) { x.moveTo(px + r, py); x.arc(px, py, r, 0, TAU); } x.fillStyle = '#a9c1e4'; x.fill();
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = '#c9daf1'; x.beginPath(); for (const [px, py, r] of puffs) { x.moveTo(px - r * 0.06 + r * 0.97, py - r * 0.1); x.arc(px - r * 0.06, py - r * 0.1, r * 0.97, 0, TAU); } x.fill();
  x.fillStyle = '#f9fcff'; x.beginPath(); for (const [px, py, r] of puffs) { x.moveTo(px - r * 0.16 + r * 0.88, py - r * 0.24); x.arc(px - r * 0.16, py - r * 0.24, r * 0.88, 0, TAU); } x.fill();
  const g = x.createLinearGradient(0, cy - h * 0.5, 0, cy); g.addColorStop(0, 'rgba(170,195,230,0)'); g.addColorStop(1, 'rgba(150,178,222,.55)');
  x.fillStyle = g; x.fillRect(0, 0, w, cy);
  x.fillStyle = '#ffffff'; for (const [px, py, r] of puffs) if (py < cy - h * 0.3) { x.beginPath(); x.arc(px - r * 0.3, py - r * 0.45, r * 0.42, 0, TAU); x.fill(); }
  return c;
}
function ridge(tw, seed, oct) {
  const R = rng(seed), comps = [];
  for (let k = 1; k <= oct; k++) comps.push([k, R() * TAU, 1 / Math.pow(k, 1.45)]);
  const f = x => { let v = 0, n = 0; for (const [k, ph, a] of comps) { v += a * (1 - Math.abs(Math.sin(Math.PI * k * x / tw + ph))); n += a; } return v / n; };
  let lo = 1, hi = 0; for (let x = 0; x < tw; x += 4) { const v = f(x); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return x => (f(x) - lo) / (hi - lo);
}
function mountains(tw, hmax, seed, top, bot, snow, shadeA) {
  const pad = 4, [c, x] = mk(tw, hmax + pad, Math.min(dpr, 1.5)), f = ridge(tw, seed, 10), base = hmax + pad;
  const Y = xx => base - hmax * (0.12 + 0.88 * f(xx));
  x.beginPath(); x.moveTo(0, base); for (let xx = 0; xx <= tw; xx += 3) x.lineTo(xx, Y(xx)); x.lineTo(tw, base); x.closePath();
  const g = x.createLinearGradient(0, 0, 0, base); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fill();
  x.save(); x.clip();
  for (let xx = 0; xx < tw; xx += 2) {
    const y = Y(xx), sl = (Y(xx + 3) - Y(xx - 3)) / 6, d = (base - y) * 0.75;
    if (sl < 0) { x.fillStyle = `rgba(160,172,240,${Math.min(0.16, -sl * 0.3)})`; x.fillRect(xx, y, 2, d); }
    else { x.fillStyle = `rgba(6,8,30,${Math.min(shadeA, sl * 0.4)})`; x.fillRect(xx, y, 2, d); }
    if (snow) {
      const v = f(xx);
      if (v > 0.7) { const sd = (v - 0.7) * hmax * (1 + 0.2 * Math.sin(xx * 0.09)); x.fillStyle = sl < 0 ? 'rgba(150,160,215,.85)' : 'rgba(92,102,160,.85)'; x.fillRect(xx, y - 1, 2, sd); }
    }
  }
  const hz = x.createLinearGradient(0, base - hmax * 0.4, 0, base); hz.addColorStop(0, 'rgba(110,80,160,0)'); hz.addColorStop(1, 'rgba(110,80,160,.5)');
  x.fillStyle = hz; x.fillRect(0, 0, tw, base);
  x.restore();
  return c;
}
function cityLayer(tw, hmax) {
  const [c, x] = mk(tw, hmax + 6, Math.min(dpr, 1.5)), base = hmax + 6, R = rng(41);
  const row = (n, hs, body, lit, shade, win) => {
    for (let i = 0; i < n; i++) {
      const w = (14 + R() * 38) * hmax / 120, tall = R() < 0.12, h = hmax * (tall ? 0.7 + R() * 0.3 : 0.22 + R() * 0.45) * hs, x0 = R() * tw;
      wrapDraw(tw, x0, w, xx => {
        x.fillStyle = body; x.fillRect(xx, base - h, w, h);
        x.fillStyle = lit; x.fillRect(xx, base - h, w * 0.36, h);
        x.fillStyle = shade; x.fillRect(xx + w * 0.86, base - h, w * 0.14, h);
        const cw = Math.max(2.4, w / 7), rh = Math.max(2.6, hmax / 34), on = 0.25 + R() * 0.3;
        for (let yy = base - h + rh; yy < base - 2; yy += rh) for (let wx = xx + cw * 0.5; wx < xx + w - cw * 0.5; wx += cw) {
          const q = R(); if (q > on) continue;
          x.fillStyle = win[q < on * 0.15 ? 2 : q < on * 0.5 ? 1 : 0]; x.fillRect(wx, yy, cw * 0.5, rh * 0.45);
        }
        if (tall) { x.fillStyle = shade; x.fillRect(xx + w * 0.45, base - h - hmax * 0.12, 1.5, hmax * 0.12); x.fillRect(xx + w * 0.2, base - h - 4, w * 0.6, 4); x.fillStyle = '#ff5a5a'; x.fillRect(xx + w * 0.45 - 1, base - h - hmax * 0.12 - 2, 3.5, 3.5); }
      });
    }
  };
  row(Math.floor(tw / 26), 1.05, '#141a44', '#1b2352', '#0d1232', ['rgba(255,210,130,.9)', 'rgba(255,238,196,.85)', 'rgba(170,214,255,.75)']);
  row(Math.floor(tw / 34), 0.85, '#1a2150', '#222a5e', '#121838', ['rgba(255,200,120,.95)', 'rgba(255,232,180,.9)', 'rgba(255,170,200,.8)']);
  const g = x.createLinearGradient(0, 0, 0, base); g.addColorStop(0, 'rgba(60,40,110,0)'); g.addColorStop(1, 'rgba(120,80,150,.4)');
  x.fillStyle = g; x.globalCompositeOperation = 'source-atop'; x.fillRect(0, 0, tw, base);
  return c;
}
function treeRow(tw, h, seed, dark, light, hi) {
  const [c, x] = mk(tw, h * 1.7, Math.min(dpr, 1.5)), base = h * 1.7, R = rng(seed);
  const blobs = [];
  for (let xx = 0; xx < tw; xx += h * (0.25 + R() * 0.35)) { const r = h * (0.35 + R() * 0.5); blobs.push([xx, base - r * 0.9 - R() * h * 0.25, r]); }
  for (const [bx, by, r] of blobs) wrapDraw(tw, bx, r, xx => { x.fillStyle = dark; x.beginPath(); x.arc(xx, by, r, 0, TAU); x.fill(); x.fillRect(xx - r, by, r * 2, base - by); });
  for (const [bx, by, r] of blobs) wrapDraw(tw, bx, r, xx => {
    x.fillStyle = light; x.beginPath(); x.arc(xx - r * 0.2, by - r * 0.22, r * 0.72, 0, TAU); x.fill();
    x.fillStyle = hi; x.beginPath(); x.arc(xx - r * 0.38, by - r * 0.45, r * 0.32, 0, TAU); x.fill();
  });
  return c;
}
function pylonLayer(tw, h) {
  const step = 560, n = Math.max(2, Math.round(tw / step)); tw = n * step;
  const [c, x] = mk(tw, h * 1.05, Math.min(dpr, 1.5)), base = h * 1.05;
  const col = 'rgba(12,16,44,.85)'; x.strokeStyle = col; x.lineWidth = 1.6;
  const top = [];
  for (let i = 0; i < n; i++) {
    const px = i * step + step * 0.3, w = h * 0.16;
    const pyl = ox => {
      x.beginPath(); x.moveTo(ox - w / 2, base); x.lineTo(ox - w * 0.08, base - h); x.moveTo(ox + w / 2, base); x.lineTo(ox + w * 0.08, base - h);
      for (let k = 1; k < 9; k++) { const t = k / 9, yy = base - h * t, hw = lerp(w / 2, w * 0.08, t), t2 = (k - 1) / 9, hw2 = lerp(w / 2, w * 0.08, t2), y2 = base - h * t2; x.moveTo(ox - hw2, y2); x.lineTo(ox + hw, yy); x.moveTo(ox + hw2, y2); x.lineTo(ox - hw, yy); }
      for (const t of [0.7, 0.86]) { const yy = base - h * t, aw = h * (t > 0.8 ? 0.2 : 0.26); x.moveTo(ox - aw, yy); x.lineTo(ox + aw, yy); x.moveTo(ox - aw, yy); x.lineTo(ox - h * 0.05, yy - h * 0.06); x.moveTo(ox + aw, yy); x.lineTo(ox + h * 0.05, yy - h * 0.06); }
      x.stroke();
    };
    pyl(px); if (px + w > tw) pyl(px - tw);
    top.push(px);
  }
  x.strokeStyle = 'rgba(12,16,44,.55)'; x.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const a = top[i], b = top[i] + step;
    for (const [t, dx] of [[0.7, -0.26], [0.7, 0.26], [0.86, -0.2], [0.86, 0.2]]) {
      const yy = base - h * t, ax = a + dx * h, bx = b + dx * h;
      for (const o of [0, -tw]) { x.beginPath(); x.moveTo(ax + o, yy); x.quadraticCurveTo((ax + bx) / 2 + o, yy + h * 0.09, bx + o, yy); x.stroke(); }
    }
  }
  return c;
}
function meadowStrip(tw, h, t, seed) {
  const [c, x] = mk(tw, h, Math.min(dpr, 1.5)), R = rng(seed), sc = lerp(0.35, 1.25, t);
  const greens = ['#5aa53f', '#7cc552', '#9bd86a', '#4c9636', '#b4e27e'];
  const nG = Math.floor(tw * h / (26 * sc * sc));
  x.lineCap = 'round';
  for (let i = 0; i < nG; i++) {
    const gx = R() * tw, gy = R() * h, l = (4 + R() * 7) * sc;
    x.strokeStyle = greens[Math.floor(R() * greens.length)]; x.lineWidth = Math.max(0.8, 1.3 * sc);
    x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + l * 0.25, gy - l); x.stroke();
  }
  const cols = ['#ffffff', '#fff4b0', '#ffd84a', '#ff9ec4', '#f7b7d2', '#b9a2f2', '#ff7b67'];
  const patches = Math.floor(tw / (90 * sc));
  for (let p = 0; p < patches; p++) {
    const px = R() * tw, py = R() * h, col = cols[Math.floor(R() * cols.length)], n = 6 + Math.floor(R() * 16), spread = (18 + R() * 40) * sc;
    for (let i = 0; i < n; i++) {
      const fx = px + (R() - 0.5) * spread * 2, fy = py + (R() - 0.5) * spread * 0.5, r = (0.9 + R() * 1.6) * sc;
      wrapDraw(tw, fx, r, xx => { x.fillStyle = col; x.beginPath(); x.arc(xx, fy, r, 0, TAU); x.fill(); });
    }
  }
  return c;
}
function pathTile(tw, h) {
  const [c, x] = mk(tw, h), R = rng(77), top = h * 0.32, bot = h * 0.86;
  // seamless: wave frequencies repeat exactly over the tile width
  const k1 = TAU * Math.round(tw * 0.013 / TAU) / tw, k2 = TAU * Math.round(tw * 0.041 / TAU) / tw;
  const E = (xx, b) => (b ? bot : top) + Math.sin(xx * k1 + (b ? 2 : 0)) * h * 0.05 + Math.sin(xx * k2 + (b ? 1 : 3)) * h * 0.03;
  x.beginPath(); x.moveTo(0, E(0, 0)); for (let xx = 0; xx <= tw; xx += 6) x.lineTo(xx, E(xx, 0)); for (let xx = tw; xx >= 0; xx -= 6) x.lineTo(xx, E(xx, 1)); x.closePath();
  const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#d2bb84'); g.addColorStop(0.5, '#e3cf9d'); g.addColorStop(1, '#cdb47c');
  x.fillStyle = g; x.fill();
  x.save(); x.clip(); x.lineCap = 'round';
  for (let i = 0; i < tw / 6; i++) {
    const px = R() * tw, py = lerp(top, bot, R()), l = 10 + R() * 40;
    wrapDraw(tw, px, l, xx => { x.strokeStyle = R() < 0.5 ? 'rgba(255,246,214,.55)' : 'rgba(160,128,80,.32)'; x.lineWidth = 1 + R() * 2; x.beginPath(); x.moveTo(xx, py); x.lineTo(xx + l, py + (R() - 0.5) * 2); x.stroke(); });
  }
  for (let i = 0; i < tw / 10; i++) {
    const px = R() * tw, py = lerp(top, bot, R()), r = 1 + R() * 2.6;
    wrapDraw(tw, px, r, xx => { x.fillStyle = 'rgba(130,105,70,.5)'; x.beginPath(); x.ellipse(xx + 0.6, py + 0.8, r, r * 0.7, 0, 0, TAU); x.fill(); x.fillStyle = '#efe2bf'; x.beginPath(); x.ellipse(xx, py, r, r * 0.7, 0, 0, TAU); x.fill(); });
  }
  x.restore();
  return c;
}
function grassSprite(w, h, R, dark, mid, light) {
  const [c, x] = mk(w, h);
  const n = 9 + Math.floor(R() * 8);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const bx = w / 2 + (R() - 0.5) * w * 0.55, bh = h * (0.45 + R() * 0.55), lean = (R() - 0.35) * w * 0.4, bw = 2 + R() * 3;
    const g = x.createLinearGradient(0, h, 0, h - bh); g.addColorStop(0, pass ? mid : dark); g.addColorStop(1, light);
    x.fillStyle = g; x.beginPath(); x.moveTo(bx - bw, h); x.quadraticCurveTo(bx + lean * 0.3, h - bh * 0.6, bx + lean, h - bh); x.quadraticCurveTo(bx + lean * 0.3 + bw * 0.4, h - bh * 0.55, bx + bw, h); x.fill();
  }
  return c;
}
function flowerSprite(kind, R) {
  const w = 34, h = 70, [c, x] = mk(w, h), cx = w / 2, top = 12 + R() * 8;
  x.strokeStyle = '#3f8a32'; x.lineWidth = 2; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx, h); x.quadraticCurveTo(cx + (R() - 0.5) * 8, (h + top) / 2, cx, top); x.stroke();
  x.fillStyle = '#5aa843'; x.beginPath(); x.ellipse(cx + 5, h - 18, 7, 2.6, -0.5, 0, TAU); x.fill();
  const petals = (n, r, pw, col, hi) => {
    for (let i = 0; i < n; i++) { const a = i / n * TAU; x.save(); x.translate(cx, top); x.rotate(a); x.fillStyle = col; x.beginPath(); x.ellipse(0, -r, pw, r, 0, 0, TAU); x.fill(); if (hi) { x.fillStyle = hi; x.beginPath(); x.ellipse(-pw * 0.3, -r * 1.1, pw * 0.4, r * 0.5, 0, 0, TAU); x.fill(); } x.restore(); }
  };
  const ctr = (r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, top, r, 0, TAU); x.fill(); };
  if (kind === 0) { petals(11, 5.5, 1.9, '#ffffff', null); ctr(2.8, '#f2b820'); }
  else if (kind === 1) { petals(8, 6, 3.2, R() < 0.5 ? '#f48bb3' : '#e8559a', 'rgba(255,255,255,.45)'); ctr(2.4, '#f7cf3e'); }
  else if (kind === 2) { petals(5, 4.2, 3.4, '#ffd23b', 'rgba(255,255,255,.5)'); ctr(1.8, '#e59a12'); }
  else if (kind === 3) { for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#a48ae0' : '#8a6fd1'; x.beginPath(); x.ellipse(cx + (i % 2 ? 2 : -2), top + i * 2.6, 2.6, 2, 0, 0, TAU); x.fill(); } }
  else { petals(4, 5, 4.6, '#ec4a36', 'rgba(255,190,170,.5)'); ctr(2.2, '#2c1b18'); }
  return c;
}
function leafClump(w, h, R, cols, blur, flat) {
  const [c, x] = mk(w, h, Math.min(dpr, 1.5));
  if (blur && 'filter' in x) x.filter = `blur(${blur}px)`;
  const m = Math.min(w, h), marg = m * 0.27 + (blur || 0) * 3;
  const cx = w / 2, cy = flat ? h * 0.62 : h / 2, rx = Math.max(6, w / 2 - marg), ry = Math.max(6, cy - marg);
  const pts = [];
  for (let i = 0; i < 70; i++) {
    const a = R() * TAU, d = Math.sqrt(R());
    let px = cx + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d;
    if (flat && py > h * 0.96) py = h * 0.96;
    pts.push([px, py, (0.12 + R() * 0.14) * m]);
  }
  x.fillStyle = cols[0]; for (const [px, py, r] of pts) { x.beginPath(); x.arc(px + r * 0.12, py + r * 0.18, r, 0, TAU); x.fill(); }
  if (flat) x.fillRect(cx - rx * 0.9, cy, rx * 1.8, h - cy);
  x.fillStyle = cols[1]; for (const [px, py, r] of pts) if (py < cy + ry * 0.3) { x.beginPath(); x.arc(px - r * 0.12, py - r * 0.16, r * 0.8, 0, TAU); x.fill(); }
  x.fillStyle = cols[2]; for (const [px, py, r] of pts) if (px - cx + (py - cy) * 1.1 < -rx * 0.05) { x.beginPath(); x.arc(px - r * 0.28, py - r * 0.34, r * 0.5, 0, TAU); x.fill(); }
  for (let i = 0; i < 140; i++) {
    const a = R() * TAU, d = 0.9 + R() * 0.35, px = cx + Math.cos(a) * (rx + m * 0.08) * d, py = cy + Math.sin(a) * (ry + m * 0.08) * d;
    if (flat && py > h * 0.9) continue;
    const lit = Math.cos(a) * 0.7 + Math.sin(a) * 0.7 < 0;
    x.fillStyle = lit ? cols[3] : cols[0];
    x.save(); x.translate(px, py); x.rotate(a + (R() - 0.5)); x.beginPath(); x.ellipse(0, 0, Math.min(w, h) * 0.05, Math.min(w, h) * 0.022, 0, 0, TAU); x.fill(); x.restore();
  }
  return c;
}
function trunkSprite(w, h, blur) {
  const [c, x] = mk(w * 3, h, Math.min(dpr, 1.5));
  if (blur && 'filter' in x) x.filter = `blur(${blur}px)`;
  const cx = w * 1.5;
  const g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); g.addColorStop(0, '#6b5a4c'); g.addColorStop(0.35, '#4a3d33'); g.addColorStop(1, '#241c17');
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - w * 0.62, h); x.bezierCurveTo(cx - w * 0.4, h * 0.6, cx - w * 0.55, h * 0.3, cx - w * 0.3, 0); x.lineTo(cx + w * 0.22, 0); x.bezierCurveTo(cx + w * 0.45, h * 0.35, cx + w * 0.38, h * 0.65, cx + w * 0.7, h); x.fill();
  x.strokeStyle = '#3a2f27'; x.lineWidth = w * 0.22; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx - w * 0.2, h * 0.32); x.quadraticCurveTo(cx - w * 0.9, h * 0.2, cx - w * 1.35, h * 0.08); x.stroke();
  x.beginPath(); x.moveTo(cx + w * 0.1, h * 0.22); x.quadraticCurveTo(cx + w * 0.8, h * 0.14, cx + w * 1.3, h * 0.02); x.stroke();
  x.strokeStyle = 'rgba(160,140,120,.35)'; x.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const yy = h * (0.3 + i * 0.05); x.beginPath(); x.moveTo(cx - w * 0.35, yy); x.quadraticCurveTo(cx - w * 0.2, yy + 8, cx - w * 0.05, yy + 3); x.stroke(); }
  return c;
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  document.body.classList.toggle('wideL', W >= 1000 && W / H >= 1.5);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const portrait = H > W * 1.15;
  HZ = H * (portrait ? 0.56 : 0.6); GY = H * (portrait ? 0.8 : 0.83); PH = H * 0.1;
  S = clamp(Math.min(H * (portrait ? 0.34 : 0.41), W * 0.6), 150, 560) / 870;
  const base = Math.max(W, 900), u = H / 900;
  L = {};
  // clouds
  {
    const tw = Math.round(base * 1.7), [c, x] = mk(tw, HZ, Math.min(dpr, 1.5)), R = rng(5);
    const n = Math.round(tw / 300);
    for (let i = 0; i < n; i++) {
      const big = i % 3 !== 1, cw = (big ? 300 + R() * 260 : 140 + R() * 120) * Math.max(0.8, u), ch = cw * (big ? 0.5 + R() * 0.15 : 0.32);
      const spC = cloudSprite(cw, ch, R), cx = (i + R() * 0.6) / n * tw, cy = big ? HZ - H * (0.06 + R() * 0.16) : H * (0.08 + R() * 0.18);
      wrapDraw(tw, cx, cw / 2, xx => x.drawImage(spC, xx - cw / 2, cy - spC.h * 0.94, cw, spC.h));
    }
    L.clouds = tint(c, '#1b2458', 0.72);
  }
  const mtw = Math.round(base * 1.6);
  L.mtFar = mountains(mtw, H * 0.3, 11, '#28346e', '#3b3f7f', true, 0.3);
  L.mtNear = mountains(Math.round(base * 1.3), H * 0.16, 23, '#1a2356', '#2a2c66', false, 0.25);
  L.city = cityLayer(Math.round(base * 1.4), H * 0.12);
  L.treeFar = treeRow(Math.round(base * 1.2), H * 0.03, 3, '#17304a', '#1f3d58', '#2a4f6a');
  L.pylons = pylonLayer(Math.round(base * 1.6), H * 0.2);
  L.treeMid = treeRow(Math.round(base * 1.3), H * 0.055, 9, '#102a35', '#17383f', '#22504c');
  // meadow strips between horizon and path
  L.strips = [];
  const pTop = GY - PH * 0.55, ts = [0, 0.12, 0.28, 0.48, 0.72, 1];
  for (let i = 0; i < ts.length - 1; i++) {
    const y0 = lerp(HZ, pTop, ts[i]), y1 = lerp(HZ, pTop, ts[i + 1]), t = (ts[i] + ts[i + 1]) / 2;
    L.strips.push({ c: tint(meadowStrip(Math.round(base * 1.2), y1 - y0 + 4, t, 100 + i), NIGHT, 0.6), y: y0, par: 0.25 + 0.72 * Math.pow(t, 1.3) });
  }
  const fy0 = GY + PH * 0.45;
  L.stripFront = tint(meadowStrip(Math.round(base * 1.2), H - fy0, 1.3, 200), NIGHT, 0.56);
  L.stripFrontY = fy0;
  L.path = tint(pathTile(1200, PH * 1.2), NIGHT, 0.58);
  // sway sprites
  const R = rng(17), gs = [];
  for (let i = 0; i < 5; i++) gs.push(tint(grassSprite(46, 48, R, '#2f7a2a', '#4f9f37', i % 2 ? '#b6e47a' : '#93d35f'), NIGHT, 0.55));
  const fs = []; for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) fs.push(tint(flowerSprite(k, R), NIGHT, 0.45));
  L.sway = [];
  const ftw = Math.round(base * 1.3);
  const add = (y0, y1, par0, par1, n, sc0, sc1, fl) => {
    for (let i = 0; i < n; i++) {
      const t = R(), y = lerp(y0, y1, t), isF = R() < fl;
      L.sway.push({ x: R() * ftw, y, par: lerp(par0, par1, t), sc: lerp(sc0, sc1, t) * (0.8 + R() * 0.4) * Math.max(0.7, u), sp: isF ? fs[Math.floor(R() * fs.length)] : gs[Math.floor(R() * gs.length)], ph: R() * TAU, tw: ftw });
    }
  };
  add(GY - PH * 0.62, GY - PH * 0.4, 0.95, 0.99, Math.round(ftw / 22), 0.7, 0.85, 0.45);
  add(GY + PH * 0.42, H * 1.02, 1.03, 1.3, Math.round(ftw / 9), 1, 1.9, 0.4);
  L.sway.sort((a, b) => a.y - b.y);
  L.swayBack = L.sway.filter(s => s.par < 1); L.swayFront = L.sway.filter(s => s.par >= 1);
  // foreground bushes and trees
  const blur = reduce ? 2 : 3;
  const bushCols = [['#1d4f24', '#2f7a34', '#57a845', '#8fd46a'], ['#1b4a2a', '#2c6f3c', '#4f9c4c', '#86c96b']];
  L.bushes = [];
  const btw = Math.round(base * 1.8), nb = 5;
  for (let i = 0; i < nb; i++) {
    const bw = clamp(W * 0.4, 160, 600) * (0.8 + R() * 0.4), bh = clamp(H * 0.18, 90, 210) * (0.85 + R() * 0.3);
    L.bushes.push({ c: tint(leafClump(bw, bh, R, bushCols[i % 2], blur, true), '#060a22', 0.64), x: (i + R() * 0.5) / nb * btw, w: bw, h: bh, ph: R() * TAU, tw: btw });
  }
  L.trees = [];
  const ttw = Math.round(base * 2.3), treeCols = [['#173f22', '#24602f', '#3f8a3c', '#7cc35c'], ['#163a26', '#225a35', '#3a8044', '#72b968']];
  for (let i = 0; i < 2; i++) {
    const tw = clamp(W * 0.045, 18, 76);
    const tr = { trunk: tint(trunkSprite(tw, H * 1.15, blur), '#060a22', 0.55), x: (i * 0.5 + 0.18 + R() * 0.12) * ttw, tw: ttw, w: tw, clumps: [] };
    for (let j = 0; j < 6; j++) {
      const cw = clamp(W * 0.5, 170, 480) * (0.7 + R() * 0.5), ch = cw * (0.62 + R() * 0.2);
      tr.clumps.push({ c: tint(leafClump(cw, ch, R, treeCols[(i + j) % 2], blur, false), '#060a22', 0.64), dx: (j - 2.5) * cw * 0.42 + (R() - 0.5) * 40, dy: -H * 0.02 + R() * H * 0.2 - (Math.abs(j - 2.5) < 1.5 ? H * 0.06 : 0), w: cw, h: ch, ph: R() * TAU });
    }
    L.trees.push(tr);
  }
  L.hang = [];
  const htw = Math.round(base * 1.5);
  for (let i = 0; i < 3; i++) {
    const cw = clamp(W * 0.45, 160, 440) * (0.8 + R() * 0.4), ch = cw * 0.6;
    L.hang.push({ c: tint(leafClump(cw, ch, R, treeCols[i % 2], blur, false), '#060a22', 0.66), x: (i + 0.5) / 3 * htw, y: -ch * (0.35 + R() * 0.2), w: cw, h: ch, ph: R() * TAU, tw: htw });
  }
  // sky
  L.sky = ctx.createLinearGradient(0, 0, 0, HZ);
  L.sky.addColorStop(0, '#060b2a'); L.sky.addColorStop(0.45, '#121a52'); L.sky.addColorStop(0.8, '#33307a'); L.sky.addColorStop(1, '#6e4a8e');
  L.mead = ctx.createLinearGradient(0, HZ, 0, H);
  L.mead.addColorStop(0, '#3d4f5e'); L.mead.addColorStop((GY - HZ) / (H - HZ), '#2c4a44'); L.mead.addColorStop(1, '#1f3d34');
  // moon, its glow, and stars
  const mr = clamp(Math.min(W, H) * 0.045, 20, 46), mx = W * (W < 700 ? 0.84 : 0.86), my = H * (W < 700 ? 0.2 : 0.15);
  L.glow = ctx.createRadialGradient(mx, my, mr, mx, my, Math.max(W, H) * 0.5);
  L.glow.addColorStop(0, 'rgba(200,210,255,.32)'); L.glow.addColorStop(0.2, 'rgba(170,180,250,.12)'); L.glow.addColorStop(1, 'rgba(170,180,250,0)');
  {
    const [c, x] = mk(mr * 2 + 4, mr * 2 + 4, 2), o = mr + 2, g = x.createRadialGradient(o - mr * 0.3, o - mr * 0.3, 0, o, o, mr);
    g.addColorStop(0, '#fffdf0'); g.addColorStop(1, '#e6dcc0'); x.fillStyle = g; x.beginPath(); x.arc(o, o, mr, 0, TAU); x.fill();
    x.fillStyle = 'rgba(170,160,130,.28)';
    for (const [a, b, r] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.1, 0.4, 0.12], [0.35, -0.35, 0.1]]) { x.beginPath(); x.arc(o + a * mr, o + b * mr, r * mr, 0, TAU); x.fill(); }
    L.moon = { c, x: mx - o, y: my - o };
  }
  L.stars = [];
  const RS = rng(99), ns = Math.round(clamp(W * HZ / 5000, 50, 240));
  for (let i = 0; i < ns; i++) L.stars.push({ x: RS() * W, y: Math.pow(RS(), 1.4) * HZ * 0.85, r: 0.5 + RS() * RS() * 1.6, ph: RS() * TAU, sp: 1 + RS() * 3 });
  // speeds & gaps
  gapBase = Math.max(clamp(W * 0.3, 140, 470) / S, FINAL_GAP + 300);
  gapMax = clamp((W - 40) / S - 520, gapBase * 1.05, gapBase * 1.6);
  particles = [];
  const np = reduce ? 0 : Math.round(clamp(W / 40, 12, 36));
  for (let i = 0; i < np; i++) particles.push(newParticle(true));
}

/* ---------------- state ---------------- */
const FINAL_GAP = 455;
const TAB_G = strideTable(GUY), TAB_D = strideTable(DIYA);
const V_WALK = 0.92 * TAB_G[0], V_RUN = 1.55 * TAB_G[4];
let gapBase = 700, gapMax = 1000;
let mode = 'walk', boost = 0, time = 0, camP = 0, endT = -1, captionShown = false, fgExtra = 0, fgExtraT = 0, fade = 0, fadeDir = 0;
const her = {}, him = {};
let rose = 'him', handG = [0, 0], handD = [0, 0], hearts = [], particles = [], lines = [], words = [], sorryT = 0, sorryN = 0, loveShown = false;
let pan = 0, rockets = [], sparks = [], flashes = [], fwT = 1.2, finale = null, letterShown = false, letterOpen = false, cityOff = 0;
const easeBack = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
function reset() {
  mode = 'walk'; boost = 0; endT = -1; captionShown = false; fgExtraT = 0;
  Object.assign(her, { p: gapBase / 2, v: V_WALK, ph: 0, face: 1, flipT: -1, head: 'p', pop: 1, marks: -1, pose: null, dupA: -0.4, dupS: 1 });
  Object.assign(him, { p: -gapBase / 2, v: V_WALK, ph: 0.35, face: 1, head: 'p', pop: 1, marks: -1, pose: null, surpT: -1 });
  camP = 0; pan = 0; rose = 'him'; hearts = []; words = []; sorryT = 0; sorryN = 0; loveShown = false; finale = null; letterShown = false;
  closeLetter(); letterEl.classList.remove('seen'); readB.hidden = true;
  setNote('Tap Fast to run', 'Tap it again to go even faster');
  hud.classList.remove('hide'); hud2.classList.add('hide'); againB.hidden = true;
  fastB.disabled = stopB.disabled = false;
}
function setNote(a, b, big) {
  noteEl.classList.toggle('big', !!big);
  noteEl.innerHTML = '';
  noteEl.append(a);
  if (b) { const s = document.createElement('small'); s.textContent = b; noteEl.append(s); }
  noteEl.classList.remove('hide');
}
function setHead(c, k) { if (c.head !== k) { c.head = k; c.pop = 0; } }

function newParticle(init) {
  const R = Math.random, fly = R() < 0.72;
  return { x: init ? R() * W : -20 - R() * 80, y: fly ? HZ - H * 0.05 + R() * (H - HZ) : R() * H * 0.95, vx: fly ? 12 + R() * 30 : 40 + R() * 90, vy: fly ? (R() - 0.5) * 10 : 8 + R() * 26, r: R() * TAU, vr: (R() - 0.5) * 6,
    s: fly ? 7 + R() * 7 : 4 + R() * 4, fly, col: R() < 0.6 ? '#c98fb0' : '#e4c3d4', f: R() * TAU, fr: 1.5 + R() * 2.5 };
}

function update(dt) {
  time += dt;
  boost = Math.max(0, boost - dt * 0.2);
  // her speed
  const tv = mode === 'walk' ? V_WALK : mode === 'run' ? V_RUN * (1 + 0.6 * boost) : 0;
  her.v = approach(her.v, tv, (mode === 'stop' ? V_RUN * 0.95 : V_RUN * 1.2) * dt);
  let gap = her.p - him.p;
  if (mode !== 'stop' && gap > gapMax * 0.92) her.v = Math.min(her.v, him.v + 40);
  // his speed
  if (mode !== 'stop') {
    him.v = approach(him.v, clamp(her.v + (gap - gapBase) * 1.5, 0, V_RUN * 2.3), V_RUN * 1.3 * dt);
  } else {
    const rem = her.p - FINAL_GAP - him.p;
    const vc = Math.max(V_RUN * 0.95, her.v * 1.1);
    const want = rem > 0 ? Math.min(vc, Math.sqrt(2 * V_RUN * 0.9 * rem)) : 0;
    him.v = approach(him.v, want, V_RUN * 2.5 * dt);
    if (rem <= 1 && him.v < 40) him.v = 0;
  }
  her.p += her.v * dt; him.p += him.v * dt;
  if (her.p - him.p > gapMax) her.p = him.p + gapMax;
  // gait phases
  for (const [c, tab] of [[her, TAB_D], [him, TAB_G]]) {
    const r = clamp((c.v - V_WALK) / (V_RUN - V_WALK), 0, 1), amp = clamp(c.v / (V_WALK * 0.5), 0, 1);
    c.r = r; c.amp = amp;
    c.ph = (c.ph + dt * c.v / strideAt(tab, r)) % 1;
    c.gait = gaitPose(c.ph, r, amp);
    c.pop = Math.min(1.5, c.pop + dt * 4);
    if (c.marks >= 0) c.marks += dt;
  }
  // her pose
  let hp = her.gait;
  if (mode !== 'stop') {
    setHead(her, her.r > 0.25 ? 'h' : 'p');
  } else {
    if (her.v < 10 && her.flipT < 0) her.flipT = 0;
    if (her.flipT >= 0) {
      her.flipT += dt;
      const ft = clamp(her.flipT / 0.42, 0, 1);
      her.face = Math.cos(ft * Math.PI); if (Math.abs(her.face) < 0.06) her.face = her.face < 0 ? -0.06 : 0.06;
      if (ft > 0.5 && her.head !== 's' && endT < 1.25) { setHead(her, 's'); her.marks = 0; }
      const surprised = { ...her.gait, aN: { s: 0.4, e: 2.05 }, aF: { s: 0.28, e: 2.15 }, lean: 0.05, headRot: 0.04 };
      hp = mixPose(her.gait, surprised, ease((her.flipT - 0.15) / 0.4));
      if (endT >= 0) {
        if (endT > 1.25) setHead(her, 'h');
        const reach = { ...surprised, aN: { s: 1.0, e: 0.5 }, aF: { s: 0.3, e: 1.9 }, lean: -0.02, headRot: -0.02 };
        const hold = { ...surprised, aN: { s: 0.3, e: 1.8 }, aF: { s: 0.22, e: 2.0 }, lean: -0.02, headRot: -0.09 };
        hp = mixPose(mixPose(hp, reach, ease((endT - 1.2) / 0.55)), hold, ease((endT - 2.35) / 0.6));
      }
    }
  }
  // dupatta streams behind with speed
  const sp = clamp(her.v / V_RUN, 0, 1.6);
  her.dupA = lerp(her.dupA, -(0.35 + 0.75 * Math.min(1, sp)) + Math.sin(time * (4 + 6 * sp)) * (0.06 + 0.05 * sp), Math.min(1, dt * 6));
  her.dupS = 1 + Math.sin(time * (5 + 7 * sp) + 1) * 0.05 * (0.4 + sp);
  her.pose = hp;
  // his pose (far arm carries the rose)
  const gp = him.gait, roseArm = { s: lerp(0.85, 1.2, him.r) + 0.05 * Math.sin(him.ph * TAU * 2) * him.amp, e: lerp(0.5, 0.25, him.r) };
  let mp = { ...gp, aF: roseArm };
  if (him.surpT >= 0) { him.surpT += dt; if (him.surpT > 0.8) { him.surpT = -1; } }
  if (mode !== 'stop') setHead(him, him.surpT >= 0 ? 's' : 'p');
  if (mode === 'stop' && endT < 0 && him.v === 0 && her.flipT > 0.45) endT = 0;
  if (endT >= 0) {
    endT += dt;
    const kneel = { lN: { h: -0.12, k: -1.5, f: -1.1 + 0.12 + 1.5 }, lF: { h: 1.45, k: -1.47, f: 0.02 }, aN: { s: 0.25, e: 0.55 }, aF: roseArm, lean: -0.03, lift: 0, headRot: -0.04 };
    const offer = { ...kneel, aF: { s: 1.95, e: 0.08 }, aN: { s: 0.3, e: 0.6 } };
    const after = { ...kneel, aF: { s: 0.45, e: 0.5 }, aN: { s: 0.45, e: 1.7 }, headRot: 0.05 };
    mp = mixPose(mp, kneel, ease(endT / 0.7));
    mp = mixPose(mp, offer, ease((endT - 0.45) / 0.6));
    mp = mixPose(mp, after, ease((endT - 2.4) / 0.6));
    setHead(him, endT > 2.4 ? 'h' : endT > 0.5 ? 'n' : 'p');
    if (endT > 1.75 && rose === 'him') rose = 'fly';
    if (endT > 2.35 && rose === 'fly') rose = 'her';
    if (endT > 2.5 && !hearts.burst) { hearts.burst = 1; for (let i = 0; i < 16; i++) hearts.push({ t: -i * 0.06, x: (Math.random() - 0.5) * 120, s: 0.6 + Math.random() * 0.7, ph: Math.random() * TAU }); }
    if (endT > 1.9 && !finale) startFinale();
    if (endT > 3 && !captionShown) {
      captionShown = true; setNote('Happy New Year, Diya', countdownText(), true);
      hud2.classList.remove('hide'); againB.hidden = false;
    }
    if (endT > 5.4 && !letterShown) { letterShown = true; openLetter(); }
  }
  him.pose = mp;
  // camera
  const wideL = document.body.classList.contains('wideL');
  const panT = letterOpen && wideL ? ((W - W * 0.04 - Math.min(480, W * 0.36)) / 2 - W / 2) / S : 0;
  pan += (panT - pan) * Math.min(1, dt * 2.2);
  const tgt = (her.p + him.p) / 2 + pan, camWas = camP;
  camP += (tgt - camP) * Math.min(1, dt * (mode === 'stop' ? 2.5 : 10));
  if (endT > 4) { const d = -0.9 * (camP - camWas) * S; fgExtra += d; fgExtraT += d; }
  // particles
  const run = clamp((her.v - V_WALK) / (V_RUN - V_WALK), 0, 2);
  for (const p of particles) {
    p.x += (p.vx + run * 260) * dt; p.y += (p.vy + Math.sin(time * (p.fly ? 1.1 : 2) + p.f) * (p.fly ? 14 : 30)) * dt; p.r += p.vr * dt;
    if (p.x > W + 30 || p.y > H + 30) Object.assign(p, newParticle(false));
  }
  if (!reduce && run > 0.35 && Math.random() < dt * 22 * run) lines.push({ x: -300, y: H * (0.12 + Math.random() * 0.8), l: 120 + Math.random() * 260, v: 1500 + Math.random() * 900, a: Math.min(1, run) });
  for (const l of lines) l.x += l.v * dt;
  lines = lines.filter(l => l.x < W + 50);
  for (const h of hearts) h.t += dt;
  // "wait! Diya!" while he chases her, "I love you" when he offers the rose
  const chasing = mode === 'run' || (mode === 'stop' && endT < 0 && him.v > V_WALK * 0.6);
  if (chasing) {
    sorryT -= dt;
    if (sorryT <= 0) {
      sorryT = 0.55; const odd = sorryN++ % 2;
      words.push({ txt: odd ? 'Diya!' : 'wait!', t: 0, life: 1.3, ox: -5, side: odd ? 0.72 : -0.72, oy: odd ? -236 : -266, rot: odd ? 0.1 : -0.12, size: 1, love: false });
    }
  } else sorryT = 0;
  if (endT > 0.8 && !loveShown) {
    loveShown = true;
    words.push({ txt: 'I love you', t: 0, life: 3, ox: -70, oy: -300, rot: -0.07, size: 1.8, love: true });
  }
  for (const w of words) w.t += dt;
  words = words.filter(w => w.t < w.life);
  updateFireworks(dt);
  fgExtra += (fgExtraT - fgExtra) * Math.min(1, dt * 4);
  if (fadeDir) { fade = clamp(fade + fadeDir * dt * 2.6, 0, 1); if (fade === 1 && fadeDir > 0) { reset(); fadeDir = -1; } else if (fade === 0 && fadeDir < 0) fadeDir = 0; }
}

function wind(x) { return 0.1 + 0.22 * clamp(her.v / V_RUN, 0, 1.6) + 0.12 * Math.sin(x * 0.004 - time * 2.1) + 0.06 * Math.sin(x * 0.013 - time * 3.6); }
function drawSway(list, off) {
  for (const s of list) {
    let x = ((s.x + off * s.par) % s.tw + s.tw) % s.tw;
    for (const xx of [x, x - s.tw]) {
      if (xx < -60 || xx > W + 60) continue;
      const k = -(wind(xx) + 0.06 * Math.sin(time * 3 + s.ph)) * (reduce ? 0.3 : 1), w = s.sp.w * s.sc, h = s.sp.h * s.sc;
      ctx.setTransform(dpr, 0, dpr * k, dpr, dpr * xx, dpr * s.y);
      ctx.drawImage(s.sp, -w / 2, -h, w, h);
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function heartPath(s) { ctx.beginPath(); ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.1, 0, -s * 0.45); ctx.bezierCurveTo(s * 0.45, -s * 1.1, s * 1.1, -s * 0.35, 0, s * 0.35); ctx.closePath(); }

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const off = camP * S, A = reduce ? 0.35 : 1;
  ctx.fillStyle = L.sky; ctx.fillRect(0, 0, W, HZ + 2);
  ctx.fillStyle = L.glow; ctx.fillRect(0, 0, W, HZ);
  ctx.fillStyle = '#fff';
  for (const st of L.stars) { ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * st.sp * (reduce ? 0.2 : 1) + st.ph)); ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.drawImage(L.moon.c, L.moon.x, L.moon.y, L.moon.c.w, L.moon.c.h);
  tile(L.clouds, off * 0.015 + time * 6, 0);
  tile(L.mtFar, off * 0.03, HZ - L.mtFar.h);
  tile(L.mtNear, off * 0.055, HZ - L.mtNear.h + 2);
  tile(L.city, off * 0.09, HZ - L.city.h + 3);
  drawFireworks();
  ctx.fillStyle = L.mead; ctx.fillRect(0, HZ, W, H - HZ);
  tile(L.treeFar, off * 0.16, HZ - L.treeFar.h + H * 0.012);
  tile(L.pylons, off * 0.22, HZ - L.pylons.h + H * 0.02);
  tile(L.treeMid, off * 0.32, HZ - L.treeMid.h + H * 0.03);
  for (const s of L.strips) tile(s.c, off * s.par, s.y);
  tile(L.path, off, GY - L.path.h * 0.56);
  tile(L.stripFront, off * 1.12, L.stripFrontY);
  drawSway(L.swayBack, off);
  // characters
  if (atlasReady) {
    const sxD = W / 2 - (her.p - camP) * S, sxG = W / 2 - (him.p - camP) * S;
    him.cbF = () => { const m = ctx.getTransform(); handG = [m.e / dpr, m.f / dpr]; if (rose === 'him') { ctx.rotate(-0.22); drawRose(); } };
    him.cbN = null; her.cbF = null;
    her.cbN = () => { const m = ctx.getTransform(); handD = [m.e / dpr, m.f / dpr]; if (rose === 'her') { if (her.face < 0) ctx.scale(-1, 1); ctx.rotate(0.5); drawRose(); } };
    drawChar(GUY, him, sxG, GY);
    drawChar(DIYA, her, sxD, GY);
    if (rose === 'fly') {
      const t = ease((endT - 1.75) / 0.6), x = lerp(handG[0], handD[0], t), y = lerp(handG[1], handD[1], t) - Math.sin(t * Math.PI) * 60 * S;
      ctx.save(); ctx.translate(x, y); ctx.scale(S, S); ctx.rotate(lerp(-0.22, 0.5, t) + Math.sin(t * Math.PI) * 0.3); drawRose(); ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#d2d0ee'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  drawSway(L.swayFront, off);
  // bushes
  for (const b of L.bushes) {
    let x = ((b.x + off * 1.6) % b.tw + b.tw) % b.tw;
    for (const xx of [x, x - b.tw]) {
      if (xx < -b.w || xx > W + b.w) continue;
      const k = -(wind(xx) * 0.18 + 0.03 * Math.sin(time * 1.7 + b.ph)) * A;
      ctx.setTransform(dpr, 0, dpr * k, dpr, dpr * xx, dpr * (H + b.h * 0.08));
      ctx.drawImage(b.c, -b.w / 2, -b.h, b.w, b.h);
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // foreground trees
  for (const t of L.trees) {
    let x = ((t.x + off * 1.9 + fgExtra) % t.tw + t.tw) % t.tw;
    for (const xx of [x, x - t.tw]) {
      if (xx < -W * 0.6 || xx > W * 1.6) continue;
      const sway = Math.sin(time * 1.3 + t.x) * 0.006 * A;
      ctx.save(); ctx.translate(xx, H + 10); ctx.rotate(sway);
      ctx.drawImage(t.trunk, -t.trunk.w / 2, -t.trunk.h, t.trunk.w, t.trunk.h);
      for (const c of t.clumps) {
        const a = (Math.sin(time * 1.6 + c.ph) * 0.03 + Math.sin(time * 2.7 + c.ph * 2) * 0.015 + wind(xx) * 0.05) * A;
        ctx.save(); ctx.translate(c.dx * 0.4, -t.trunk.h + H * 0.15); ctx.rotate(a); ctx.translate(c.dx * 0.6, c.dy);
        ctx.drawImage(c.c, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore();
      }
      ctx.restore();
    }
  }
  drawFairyLights(off);
  for (const c of L.hang) {
    let x = ((c.x + off * 1.5 + fgExtra * 0.8) % c.tw + c.tw) % c.tw;
    for (const xx of [x, x - c.tw]) {
      if (xx < -c.w || xx > W + c.w) continue;
      const a = (Math.sin(time * 1.5 + c.ph) * 0.04 + wind(xx) * 0.06) * A;
      ctx.save(); ctx.translate(xx, c.y - c.h * 0.4); ctx.rotate(a); ctx.drawImage(c.c, -c.w / 2, c.h * 0.4 - c.h / 2, c.w, c.h); ctx.restore();
    }
  }
  if (atlasReady && hearts.length) {
    const sxD = W / 2 - (her.p - camP) * S, sxG = W / 2 - (him.p - camP) * S;
      const hx = (sxD + sxG) / 2, hy = GY - 640 * S;
      for (const h of hearts) {
        if (h.t < 0 || h.t > 3.2) continue;
        const a = h.t < 0.3 ? h.t / 0.3 : 1 - Math.max(0, h.t - 2.2), y = hy - h.t * 90 - Math.pow(h.t, 2) * 10, x = hx + h.x * (0.4 + h.t * 0.5) + Math.sin(h.t * 3 + h.ph) * 16;
        ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y); const s = 16 * h.s * Math.max(0.8, S * 2.2);
        heartPath(s); ctx.fillStyle = '#e8344e'; ctx.fill(); ctx.strokeStyle = '#fff5f5'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-s * 0.4, -s * 0.5, s * 0.16, s * 0.1, -0.6, 0, TAU); ctx.fill();
        ctx.restore();
      }
  }
  if (words.length && him.hx !== undefined) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const w of words) {
      const k = w.t / w.life, pop = w.t < 0.3 ? easeBack(w.t / 0.3) : 1;
      const al = w.t < 0.1 ? w.t / 0.1 : k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1;
      const fs = clamp(60 * S, 17, 29) * w.size;
      const x = him.hx + (w.ox + w.t * (w.love ? 0 : 26)) * S + (w.side || 0) * fs * 1.6, y = him.hy + (w.oy - w.t * (w.love ? 22 : 45)) * S;
      ctx.save(); ctx.translate(x, y); ctx.rotate(w.rot); ctx.scale(pop, pop); ctx.globalAlpha = clamp(al, 0, 1);
      ctx.font = `700 ${fs}px Caveat, "Segoe Print", cursive`;
      ctx.lineJoin = 'round'; ctx.lineWidth = w.love ? 5 : 3.5;
      ctx.strokeStyle = w.love ? 'rgba(170,16,48,.75)' : 'rgba(18,46,88,.62)'; ctx.strokeText(w.txt, 0, 0);
      ctx.shadowColor = w.love ? 'rgba(200,23,58,.8)' : 'rgba(16,48,92,.7)'; ctx.shadowBlur = w.love ? 16 : 7; ctx.shadowOffsetY = 1.5;
      ctx.fillStyle = '#fff'; ctx.fillText(w.txt, 0, 0);
      ctx.restore();
    }
  }
  // wind: petals, leaves, speed lines
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    if (!p.fly) continue;
    ctx.globalAlpha = clamp(0.15 + 0.85 * Math.sin(time * p.fr + p.f), 0, 1);
    ctx.drawImage(GLOW.fly, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const p of particles) {
    if (p.fly) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, 0.55 + 0.45 * Math.sin(time * 5 + p.f));
    ctx.globalAlpha = 0.8; ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.62, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.lineCap = 'round';
  for (const l of lines) { ctx.strokeStyle = `rgba(220,226,255,${0.28 * l.a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.l, l.y); ctx.stroke(); }
  if (fade > 0) { ctx.fillStyle = `rgba(8,10,36,${fade})`; ctx.fillRect(0, 0, W, H); }
}

/* ---------------- fireworks ---------------- */
const FW = [['255,206,110', '255,246,210'], ['255,110,160', '255,214,228'], ['255,70,96', '255,200,206'], ['120,224,255', '226,250,255'], ['184,140,255', '240,230,255'], ['160,255,160', '236,255,232']];
const FWG = FW.map(c => glowSprite(c[0], 24));
function launch(x, ty, kind, ci) {
  const y0 = HZ - H * 0.02, g = H * 0.9;
  rockets.push({ x, y: y0, vx: (Math.random() - 0.5) * 24, vy: -Math.sqrt(2 * g * Math.max(40, y0 - ty)), g, kind, ci });
}
function burst(x, y, kind, ci) {
  const C = FW[ci], heart = kind === 'heart', ring = kind === 'ring', willow = kind === 'willow';
  const R0 = clamp(Math.min(W, H) * 0.14, 68, 160) * (heart ? 1.25 : 0.85 + Math.random() * 0.35);
  const n = Math.round((heart ? 76 : willow ? 64 : 58) * (W < 600 ? 0.7 : 1)), drag = willow ? 1.8 : 2.4;
  for (let i = 0; i < n; i++) {
    let dx, dy;
    if (heart) { const t = i / n * TAU; dx = 16 * Math.pow(Math.sin(t), 3) / 17; dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17; }
    else { const a = i / n * TAU + Math.random() * 0.12, m = ring ? 1 : 0.5 + 0.5 * Math.sqrt(Math.random()); dx = Math.cos(a) * m; dy = Math.sin(a) * m; }
    const v = R0 * drag * (heart || ring ? 1 : 0.92 + Math.random() * 0.16);
    sparks.push({ x, y, vx: dx * v, vy: dy * v, t: 0, life: (willow ? 2.3 : 1.45) + Math.random() * 0.45, c: willow ? FW[0][0] : C[0], hi: C[1], gi: willow ? 0 : ci, w: willow ? 2 : 2.8, g: heart ? 0.05 : willow ? 0.16 : 0.09, drag, tw: Math.random() < 0.5, ph: Math.random() * TAU });
  }
  if (!reduce) flashes.push({ x, y, t: 0, r: R0 * 2.6, c: C[1] });
}
function randomFirework(busy) {
  const top = H * 0.07, bot = HZ - H * 0.2;
  const kinds = ['peony', 'peony', 'ring', 'willow'];
  launch(W * (0.07 + Math.random() * 0.86), lerp(top, bot, Math.random()), kinds[Math.floor(Math.random() * kinds.length)], Math.floor(Math.random() * FW.length));
}
function startFinale() {
  const sxD = W / 2 - (her.p - camP) * S, sxG = W / 2 - (him.p - camP) * S, cx = (sxD + sxG) / 2, ph = W < 700;
  finale = [[0, ph ? W * 0.5 : cx - W * 0.2, H * (ph ? 0.23 : 0.27), 'heart', 2], [0.3, W * 0.15, H * 0.13, 'peony', 0], [0.55, W * 0.85, H * 0.12, 'peony', 3], [0.85, cx + W * 0.18, H * 0.2, 'ring', 4],
    [1.05, W * 0.12, H * 0.3, 'ring', 1], [1.3, ph ? W * 0.5 : W * 0.3, H * (ph ? 0.25 : 0.22), 'heart', 1], [1.6, W * 0.6, H * 0.1, 'willow', 0], [2.1, W * 0.1, H * 0.16, 'peony', 5], [2.3, W * 0.9, H * 0.18, 'peony', 2]]
    .map(f => ({ at: f[0], x: clamp(f[1], W * 0.08, W * 0.92), y: f[2], k: f[3], c: f[4] }));
  finale.t = 0;
}
function updateFireworks(dt) {
  // fireworks sit far away, so they drift with the city as the camera moves
  const co = camP * S * 0.09, dx = co - cityOff; cityOff = co;
  if (Math.abs(dx) > W) { rockets = []; sparks = []; flashes = []; }
  fwT -= dt;
  if (fwT <= 0) { const end = endT > 2.6; fwT = (end ? 0.9 : 2.1) + Math.random() * (end ? 0.9 : 1.6); if (reduce) fwT *= 2.5; randomFirework(); }
  if (finale && finale.length) { finale.t += dt; while (finale.length && finale[0].at <= finale.t) { const f = finale.shift(); launch(f.x, f.y, f.k, f.c); } }
  for (const r of rockets) {
    r.vy += r.g * dt; r.x += (r.vx * dt) + dx; r.y += r.vy * dt;
    if (!reduce && Math.random() < dt * 30) sparks.push({ x: r.x, y: r.y, vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 30, t: 0, life: 0.35, c: '255,214,150', hi: '255,240,210', w: 1.4, g: 0.05, drag: 2, tw: false, ph: 0 });
    if (r.vy >= -25) { r.done = true; burst(r.x, r.y, r.kind, r.ci); }
  }
  rockets = rockets.filter(r => !r.done);
  for (const s of sparks) {
    const k = Math.exp(-s.drag * dt); s.vx *= k; s.vy *= k; s.vy += H * s.g * dt;
    s.x += s.vx * dt + dx; s.y += s.vy * dt; s.t += dt;
  }
  sparks = sparks.filter(s => s.t < s.life);
  for (const f of flashes) { f.t += dt; f.x += dx; }
  flashes = flashes.filter(f => f.t < 0.6);
}
function drawFireworks() {
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const f of flashes) {
    const a = 0.3 * (1 - f.t / 0.6), g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(${f.c},${a})`); g.addColorStop(1, `rgba(${f.c},0)`); ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,226,170,.9)';
  for (const r of rockets) { ctx.beginPath(); ctx.moveTo(r.x - r.vx * 0.05, r.y - r.vy * 0.05); ctx.lineTo(r.x, r.y); ctx.stroke(); }
  for (const s of sparks) {
    const k = s.t / s.life;
    let a = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35; if (s.tw && k > 0.45) a *= 0.45 + 0.55 * Math.abs(Math.sin(time * 30 + s.ph));
    ctx.strokeStyle = `rgba(${k < 0.18 ? s.hi : s.c},${clamp(a, 0, 1)})`; ctx.lineWidth = s.w;
    const tl = 0.08, tx = s.vx * tl, ty = s.vy * tl;
    ctx.beginPath(); ctx.moveTo(s.x - tx, s.y - ty); ctx.lineTo(s.x + (Math.abs(tx) + Math.abs(ty) < 1 ? 0.6 : 0), s.y); ctx.stroke();
    if (s.gi !== undefined) { const r = 9 * (1.2 - k * 0.6); ctx.globalAlpha = clamp(a, 0, 1) * 0.8; ctx.drawImage(FWG[s.gi], s.x - r, s.y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
  }
  ctx.globalCompositeOperation = 'source-over';
}
/* fairy lights strung between the hanging canopy clumps */
function drawFairyLights(off) {
  const pts = [];
  for (const c of L.hang) {
    const x = ((c.x + off * 1.5 + fgExtra * 0.8) % c.tw + c.tw) % c.tw;
    for (const xx of [x - c.tw, x, x + c.tw]) pts.push([xx, c.y + c.h * 0.4]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  const u = Math.max(0.75, Math.min(W, H) / 800), cols = [GLOW.gold, GLOW.pink, GLOW.warm];
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(14,10,24,.85)';
  let bi = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (bx < -40 || ax > W + 40) { continue; }
    const sag = clamp((bx - ax) * 0.3, 40, H * 0.2) * (1 + 0.04 * Math.sin(time * 1.4 + i)), mx = (ax + bx) / 2, my = Math.max(ay, by) + sag;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
    const n = Math.max(4, Math.round((bx - ax) / (34 * u)));
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 1; j < n; j++) {
      const t = j / n, x = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx, y = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by + 5 * u;
      const k = i * 31 + j, tw = reduce ? 0.85 : 0.55 + 0.45 * Math.sin(time * 2.2 + k * 1.7), r = 15 * u;
      ctx.globalAlpha = tw; ctx.drawImage(cols[k % 3], x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    bi++;
  }
}
/* countdown to the new year, in her own time zone */
function nyInfo() {
  const now = new Date(), Y = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  return { Y, ms: new Date(Y, 0, 1) - now };
}
function countdownText() {
  const { Y, ms } = nyInfo();
  if (ms <= 0) return `Welcome to ${Y}`;
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), q = n => String(n).padStart(2, '0');
  return d > 0 ? `${Y} starts in ${d}d ${h}h ${q(m)}m` : `${Y} starts in ${h}h ${q(m)}m ${q(s % 60)}s`;
}
let lastMs = nyInfo().ms;
setInterval(() => {
  const { Y, ms } = nyInfo();
  if (lastMs > 0 && ms <= 0) {
    // midnight while the page is open: a big volley
    finale = []; for (let i = 0; i < 14; i++) finale.push({ at: i * 0.28, x: W * (0.1 + Math.random() * 0.8), y: H * (0.07 + Math.random() * 0.14), k: i % 4 === 0 ? 'heart' : 'peony', c: i % FW.length });
    finale.t = 0;
    if (captionShown) setNote(`Happy ${Y}, Diya!`, `Welcome to ${Y}`, true);
  }
  lastMs = ms;
  const sm = captionShown && noteEl.querySelector('small');
  if (sm) sm.textContent = countdownText();
}, 1000);
/* the letter */
function openLetter() {
  letterOpen = true; letterEl.classList.add('open'); letterBg.classList.add('open'); document.body.classList.add('reading'); readB.hidden = true;
  letterEl.setAttribute('aria-hidden', 'false');
}
function closeLetter() {
  const was = letterOpen; letterOpen = false;
  letterEl.classList.remove('open'); letterBg.classList.remove('open'); document.body.classList.remove('reading'); letterEl.setAttribute('aria-hidden', 'true');
  if (was) { letterEl.classList.add('seen'); readB.hidden = false; }
}
letterEl.querySelectorAll('.ln').forEach((e, i) => e.style.setProperty('--i', i));
{ const img = letterEl.querySelector('.pressed'); if (img) img.src = ROSE.toDataURL(); }
closeB.addEventListener('click', closeLetter);
letterBg.addEventListener('click', closeLetter);
readB.addEventListener('click', openLetter);

// keep foreground trunks from covering the couple when they stop
function settleTrees() {
  if (mode !== 'stop') { fgExtraT = 0; return; }
  const off = camP * S, sxD = W / 2 - (her.p - camP) * S, sxG = W / 2 - (him.p - camP) * S;
  const lo = Math.min(sxD, sxG) - 200 * S, hi = Math.max(sxD, sxG) + 230 * S;
  for (const t of L.trees) {
    const x = ((t.x + off * 1.9 + fgExtraT) % t.tw + t.tw) % t.tw;
    for (const xx of [x, x - t.tw]) {
      if (xx > lo - t.w && xx < hi + t.w) {
        fgExtraT += hi + t.w * 1.6 - xx; return;
      }
    }
  }
}

/* ---------------- controls & loop ---------------- */
function goFast() {
  if (mode === 'stop' || fadeDir) return;
  if (mode === 'walk') { mode = 'run'; setNote('Faster!', 'Keep tapping Fast, or tap Stop'); }
  else { boost = Math.min(1, boost + 0.34); if (Math.random() < 0.55) { him.surpT = 0; him.marks = 0; } }
  fastB.classList.remove('pulse'); void fastB.offsetWidth; fastB.classList.add('pulse');
}
function goStop() {
  if (mode === 'stop' || fadeDir) return;
  mode = 'stop'; boost = 0; fastB.disabled = stopB.disabled = true; him.surpT = -1; setHead(him, 'p');
  noteEl.classList.add('hide'); hud.classList.add('hide');
}
fastB.addEventListener('click', goFast);
stopB.addEventListener('click', goStop);
againB.addEventListener('click', () => { if (!fadeDir) { fadeDir = 1; closeLetter(); hud2.classList.add('hide'); noteEl.classList.add('hide'); } });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && letterOpen) { closeLetter(); return; }
  if (letterOpen || e.repeat || e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === 'f' || e.key === 'F' || e.key === 'ArrowLeft') goFast();
  if (e.key === 's' || e.key === 'S' || e.key === ' ') { e.preventDefault(); goStop(); }
});
let rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const gb = gapBase; build(); if (mode !== 'stop') { const mid = (her.p + him.p) / 2, g = (her.p - him.p) / gb * gapBase; her.p = mid + g / 2; him.p = mid - g / 2; } }, 150); });

build(); reset();
if (document.fonts && document.fonts.load) document.fonts.load('700 24px Caveat').catch(() => {});
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); settleTrees(); render();
}
requestAnimationFrame(frame);
}
