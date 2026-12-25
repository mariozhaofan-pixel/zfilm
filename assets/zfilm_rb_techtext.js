/* ZFilm ReactBits TechText Vector-CAD Engine v12.0 — Dual Offscreen Sprites (<=2x DPR) + Radial CAD Lens + Spring Frame & clickKick */
(() => {
'use strict';
const W = window, D = document;
if (!W || !D || (W.ZFilmTechText && W.ZFilmTechText.__v12)) return;
const SR = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0',
MN = '"JetBrains Mono","SFMono-Regular",Consolas,monospace',
B = 16, M = Math, mx = M.max, mn = M.min, rn = M.round, ab = M.abs, pF = parseFloat,
CB = 'rgba(37,99,235,', BK = 'rgba(0,0,0,', SO = 'source-over', DO = 'destination-out', DI = 'destination-in', AL = 'alphabetic',
DX = 'data-tech-', A1 = 'data-rb-techtext', A2 = DX + 'text', AB = 'actualBoundingBox', ABA = AB + 'Ascent', SRT = 'sr-only-text', DT = 'rbTt',
clp = (v, a, b) => (v < a ? a : v > b ? b : v),
h01 = (s) => { const x = M.sin(s * 12.9898 + 78.233) * 43758.5453; return x - M.floor(x); },
ga = (e, k) => e?.getAttribute?.(k) || '',
sa = (e, k, v) => e.setAttribute(k, v),
qs = (e, s) => e.querySelector(s),
qsa = (e, s) => e.querySelectorAll(s),
mCv = () => D.createElement('canvas'),
c2 = (c) => c.getContext('2d'),
tf = (c, s) => c.setTransform(s, 0, 0, s, 0, 0),
gc = (c, m) => { c.globalCompositeOperation = m; },
fR = (c, x, y, w, h) => c.fillRect(x, y, w, h),
rg = (c, x, y, r0, r1, s) => {
const g = c.createRadialGradient(x, y, r0, x, y, r1);
for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]);
return g;
},
sp = (p, k, v, s, d) => {
if (ab(p[k]) > 0.005 || ab(p[v]) > 0.005) { p[v] += -s * p[k] - d * p[v]; p[k] += p[v]; }
else p[k] = p[v] = 0;
},
iM = (e) => e.pointerType === 'mouse',
nw = () => performance.now(),
rA = (f) => requestAnimationFrame(f),
cA = (i) => cancelAnimationFrame(i),
pl = new Set();
function mount(el, uO) {
if (!el) return null;
const o = uO || {};
let w = el, v = el.tagName === 'CANVAS' ? el : qs(el, 'canvas');
if (v?.dataset[DT] || w.dataset?.[DT]) return null;
if (v) {
if (w === v) w = v.parentElement || v;
const n = v.cloneNode(false);
v.replaceWith(n);
v = n;
} else {
v = mCv();
v.className = 'rb-tech-text-canvas';
}
const at = (k) => ga(v, k) || (w !== v && ga(w, k)) || '',
tx = (o.text || at(A1) || at(A2) || at('aria-label') || (w !== v && (qs(w, '.' + SRT)?.textContent || w.textContent)) || 'Mario Zhao Fan')
.replace(/\s+/g, ' ').trim();
if (!tx) return null;
if (w !== v) {
w.dataset[DT] = '1';
sa(w, 'aria-label', tx);
w.classList.add('rb-tech-text-wrap');
w.style.cssText += ';position:relative;display:inline-flex;align-items:flex-start;max-width:100%;min-width:0;vertical-align:bottom';
if (!v.parentNode) { w.textContent = ''; w.appendChild(v); }
let s = qs(w, '.' + SRT);
if (!s) { s = D.createElement('span'); s.className = SRT; sa(s, 'style', SR); w.appendChild(s); }
s.textContent = tx;
}
v.dataset[DT] = '1';
sa(v, A1, tx);
sa(v, A2, tx);
sa(v, 'aria-hidden', 'true');
v.style.cssText = 'display:block;max-width:100%;touch-action:pan-y;user-select:none;-webkit-tap-highlight-color:transparent;cursor:crosshair';
const C = c2(v), U = mCv(), V = mCv(), S = c2(U), E = c2(V), K = c2(mCv()), FA = mCv(), DA = mCv(), FC = c2(FA), DC = c2(DA);
if (!C || !S || !E || !K || !FC || !DC) return null;
const mT = (s) => K.measureText(s),
mW = (s) => mT(s).width,
ac = o.accentColor || at(DX + 'accent') || '#2563EB',
fo = o.fillColor || at(DX + 'fill'),
sV = at(DX + 'sweep'),
sO = o.sweep ?? (sV !== 'false' && sV !== '0'),
iM0 = o.intro || at(DX + 'intro') || 'metrics',
rO = +(o.radius || at(DX + 'radius') || 68),
ch = [...tx];
let nL = 0;
const od = ch.map((c) => (c === ' ' ? -1 : nL++)),
ph = ch.map(() => [0, 0, 0, 0, 0, 0]),
kk = [],
of = [],
on = (t, e, f, p = { passive: true }) => { t.addEventListener(e, f, p); of.push(() => t.removeEventListener(e, f)); },
mq = W.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
let rd = !!mq.matches, gl = [], dp = 1, W0 = 240, H0 = 68, lH = 40, f0 = 34, pX = 7, bY = 46, cH0 = 24, xH = 16, lR = 68, sg = '', d0 = 0;
for (let i = 1; i < ch.length; i++) if (ch[i - 1] === ' ' && ch[i] !== ' ') { d0 = i; break; }
if (od[d0] < 0) d0 = mx(0, od.findIndex((x) => x >= 0));
let lx = 0, ly = 0, lK = false, sP = 0.65, iB = false, i0 = 0, iD = rd || iM0 === 'none', iV = true, dd = false, rf = 0, lT = 0, pA = 0, pkY = 0,
pN = false, px = 120, py = 34, pH = 0, dN = false, dP = null, dI = -1, sx = 0, sy = 0, mv = 0, ax = '', fK = false, fI = d0,
boxL = 0, boxT = 0, boxW = 240, boxH = 68, boxDirty = true;
const fm = [0, 0, 24, 32],
gH = () => w.closest('h1,h2,h3,h4,.hero-name') || w.parentElement || D.body,
gC = () => w.closest('.hero-copy-col') || gH(),
syncBox = () => {
const r = v.getBoundingClientRect();
boxL = r.left; boxT = r.top; boxW = r.width; boxH = r.height; boxDirty = false;
};
function bld(fr) {
if (dd) return;
const h = gH(), cs = getComputedStyle(h), pF0 = pF(cs.fontSize) || 36, mx0 = h !== w && h.children?.length > 1,
ik = fo || (cs.color !== 'rgba(0, 0, 0, 0)' && cs.color) || '#131822',
cl = gC() || h,
vw = mx(150, (W.innerWidth || 360) - 24),
aW = mx(145, mn(vw, (cl?.clientWidth || vw) - 4)),
nd = mn(W.devicePixelRatio || 1, 2),
p0 = pF(cs.lineHeight), pL = p0 > 0 ? p0 : pF0 * 1.14,
ls = pF(cs.letterSpacing),
mk = (s) => `${cs.fontStyle || 'normal'} ${cs.fontWeight || 600} ${s}px ${cs.fontFamily || '"Newsreader",Georgia,serif'}`;
let fs = mx0 ? pF0 * 0.94 : pF0, tr = ls * 0 === 0 ? ls * 0.45 : 0;
pX = fs >= 32 ? 7 : 6;
K.font = mk(fs);
let tt = mW(tx) + mx(0, ch.length - 1) * tr;
if (tt + pX * 2 > aW) {
const k = mx(0.42, (aW - pX * 2) / mx(1, tt));
fs = mx(14.5, fs * k); tr *= k; K.font = mk(fs);
tt = mW(tx) + mx(0, ch.length - 1) * tr;
}
const s1 = `${rn(aW)}|${fs.toFixed(1)}|${pL.toFixed(1)}|${nd}|${ik}`;
if (!fr && s1 === sg && gl.length === ch.length) return;
sg = s1; dp = nd; f0 = fs; lH = mx0 ? rn(pL) : rn(fs * 1.16);
const fP = mk(fs);
K.font = mk(pF0);
const rm = mT('赵Mg'), r1 = rm[ABA] || pF0 * 0.78, r2 = rm[AB + 'Descent'] || pF0 * 0.22;
K.font = fP;
cH0 = mT('MZF')[ABA] || fs * 0.72;
xH = mT('xao')[ABA] || fs * 0.48;
bY = B + (lH - (r1 + r2)) * 0.5 + r1;
H0 = lH + B * 2;
lR = clp(rO * (fs / 40), 46, mx(68, rO));
const P = 4;
let atlasX = 0, maxPH = 2;
const rawGl = ch.map((c, i) => {
const w0 = i ? mW(tx.slice(0, i)) + i * tr : 0, gx = pX + w0, av = mx(1, mW(tx.slice(0, i + 1)) + (i + 1) * tr - w0);
if (c === ' ') return { s: 1, x: gx, r: gx + av };
const gm = mT(c),
aL = mx(0, gm[AB + 'Left'] ?? 1),
aR = gm[AB + 'Right'] || av,
aA = gm[ABA] || cH0,
aD = gm[AB + 'Descent'] ?? fs * 0.2,
iW = aL + aR,
sW = (iW + 9) | 0,
sH = (aA + aD + 9) | 0,
x0 = P + aL,
y0 = P + aA,
pw = mx(2, (sW * dp + 0.5) | 0),
p1 = mx(2, (sH * dp + 0.5) | 0),
sx0 = atlasX,
bx = gx - aL;
atlasX += pw + 4;
if (p1 > maxPH) maxPH = p1;
return {
c, s: 0, x: gx, r: mx(gx + av, bx + iW), a: aA, w: iW, h: aA + aD, bx, cx: bx + iW * 0.5, W: sW, H: sH, X: x0, Y: y0,
sx: sx0, pw, p1
};
});
const aw = mx(4, atlasX);
FA.width = DA.width = aw;
FA.height = DA.height = maxPH;
tf(FC, 1); FC.clearRect(0, 0, aw, maxPH);
tf(DC, 1); DC.clearRect(0, 0, aw, maxPH);
FC.font = DC.font = fP;
FC.textBaseline = DC.textBaseline = AL;
FC.fillStyle = ik;
DC.lineJoin = DC.lineCap = 'round';
DC.setLineDash([3.5, 2.5]);
DC.lineWidth = 2.2;
DC.strokeStyle = ac;
for (const g of rawGl) {
if (g.s) continue;
FC.setTransform(dp, 0, 0, dp, g.sx, 0);
FC.fillText(g.c, g.X, g.Y);
DC.setTransform(dp, 0, 0, dp, g.sx, 0);
gc(DC, SO);
DC.strokeText(g.c, g.X, g.Y);
gc(DC, DO);
DC.fillText(g.c, g.X, g.Y);
}
gc(DC, SO);
gl = rawGl;
W0 = mn(aW, mx(24, M.ceil((gl[gl.length - 1]?.r || tt + pX) + pX)));
if (w !== v) w.style.height = lH + 'px';
v.style.width = W0 + 'px';
v.style.height = H0 + 'px';
v.style.margin = `-${B}px 0`;
for (const q of [v, U, V]) { q.width = mx(2, (W0 * dp + 0.5) | 0); q.height = mx(2, (H0 * dp + 0.5) | 0); }
const dg = gl[d0];
if (!lK && dg && !dg.s) { lx = dg.cx; ly = bY - cH0 * 0.5; lK = true; }
else { lx = clp(lx, pX, W0 - pX); ly = clp(ly, B, H0 - B); }
fK = false;
boxDirty = true;
}
const nI = (x) => {
let b = d0, bd = 1e9;
gl.forEach((g, i) => { if (!g.s && (g.h > f0 * 0.32 || nL < 2)) { const d = ab(x - g.cx - ph[i][2]); if (d < bd) { bd = d; b = i; } } });
return b;
},
kck = (hi, t) => {
const o0 = od[hi];
if (rd || o0 < 0) return;
pkY = 0;
ch.forEach((_, i) => { if (od[i] >= 0) { const d = ab(od[i] - o0); kk.push({ i, t: t + d * 50, v: -3.42 * 0.62 ** d }); } });
wk();
},
dsh = (cl, da, fn) => { C.save(); C.lineWidth = 1; C.strokeStyle = cl; if (da) C.setLineDash(da); C.beginPath(); fn(); C.stroke(); C.restore(); };
function drw(t, dt) {
if (!gl.length) return;
let ip = 1;
if (!iD) {
if (!iB) { iB = true; i0 = t; }
ip = clp((t - i0) / 550, 0, 1);
if (ip >= 1) iD = true;
}
for (let i = kk.length - 1; i >= 0; i--) {
if (t >= kk[i].t) { const k = kk[i]; ph[k.i][1] = mn(ph[k.i][1], k.v); kk.splice(i, 1); }
}
pA = mn(0.05, pA + dt);
while (pA >= 1 / 120) {
pA -= 1 / 120;
ph.forEach((p, i) => {
sp(p, 0, 1, 0.092, 0.115);
if (p[0] < pkY) pkY = p[0];
if (!(dN && dI === i)) { sp(p, 2, 4, 0.11, 0.16); sp(p, 3, 5, 0.11, 0.16); }
});
}
const uC = dN || pN || t < pH, sn0 = mx(16, W0 - pX * 2);
let tX = lx, tY = bY - cH0 * 0.5;
if (uC) {
tX = clp(px, pX, W0 - pX);
tY = clp(py, B + 2, H0 - B - 2);
sP = M.acos(clp((0.5 - (tX - pX) / sn0) / 0.44, -1, 1));
} else if (sO && !rd) {
sP += dt * 1.18;
tX = pX + (0.5 - 0.44 * M.cos(sP)) * sn0;
} else if (gl[d0] && !gl[d0].s) tX = gl[d0].cx;
const lk = rd ? 1 : 1 - M.exp(-dt * (uC ? 18 : 9.5));
lx += (tX - lx) * lk;
ly += (tY - ly) * lk;
const n0 = mx(1, nL),
rB = (c, r0, r1, s) => rg(c, lx, ly, r0, r1, s.map((q, i) => (i & 1 ? BK + q + ')' : q))),
bl = (c, atl, fn) => {
tf(c, dp); c.clearRect(0, 0, W0, H0); gc(c, SO);
gl.forEach((g, i) => {
if (g.s) return;
const p = ph[i], lp = ip < 1 ? clp(ip * 1.42 - (od[i] / n0) * 0.42, 0, 1) : 1, a = fn(g, p, lp);
if (a > 0.005) { c.globalAlpha = a; c.drawImage(atl, g.sx, 0, g.pw, g.p1, g.x - g.X + p[2], bY + p[0] + p[3] + (1 - lp) * 4.5 - g.Y, g.W, g.H); }
});
c.globalAlpha = 1;
};
bl(S, FA, (_, __, l) => (ip < 1 ? clp((l - 0.28) / 0.72, 0, 1) : 1));
gc(S, DO); S.fillStyle = rB(S, lR * 0.14, lR, [0, 1, 0.56, 0.96, 0.84, 0.42, 1, 0]);
fR(S, lx - lR - 2, ly - lR - 2, lR * 2 + 4, lR * 2 + 4); gc(S, SO);
bl(E, DA, (g, p, l) => (ip >= 1 && ab(g.cx + p[2] - lx) > lR + g.w ? 0 : clp(l / 0.45, 0, 1)));
gc(E, DI);
const fl = ip < 1 ? clp(1 - (ip - 0.22) / 0.78, 0, 0.94) : 0;
E.fillStyle = rB(E, lR * 0.12, lR, [0, 1, 0.62, mx(0.98, fl), 0.86, mx(0.48, fl), 1, fl]);
fR(E, 0, 0, W0, H0); gc(E, SO);
tf(C, 1); C.clearRect(0, 0, v.width, v.height); tf(C, dp);
C.fillStyle = rg(C, lx, ly, 2, lR * 0.92, [0, CB + '.055)', 0.65, CB + '.02)', 1, CB + '0)']);
fR(C, lx - lR, ly - lR, lR * 2, lR * 2);
if (ip < 1) {
const ex = 1 - (1 - clp(ip / 0.48, 0, 1)) ** 3, ra = 0.64 * clp((1 - ip) / 0.55, 0, 1);
if (ra > 0.01) {
const x0 = pX - 3, x1 = x0 + (W0 - pX * 2 + 6) * ex, cy = rn(bY - cH0) + 0.5, xy = rn(bY - xH) + 0.5, by = rn(bY) + 0.5,
ln = (a, b, c, d) => { C.moveTo(a, b); C.lineTo(c, d); };
dsh(CB + ra + ')', 0, () => { ln(x0, by, x1, by); ln(x0 + 0.5, cy - 2, x0 + 0.5, by + 3); ln(x1 - 0.5, cy - 2, x1 - 0.5, by + 3); });
dsh(CB + ra * 0.68 + ')', [2.5, 2.5], () => { ln(x0, cy, x1, cy); ln(x0, xy, x1, xy); });
}
}
tf(C, 1); C.drawImage(U, 0, 0); C.drawImage(V, 0, 0); tf(C, dp);
const aI = dN && dI >= 0 ? dI : nI(lx);
fI = aI;
const ag = gl[aI];
if (!ag || ag.s) return;
const ap = ph[aI];
if (ab(ap[2]) > 0.6 || ab(ap[3]) > 0.6) {
const ox = ag.cx, oy = bY - ag.a * 0.5;
dsh(CB + '.42)', [2, 2], () => { C.moveTo(ox, oy); C.lineTo(ox + ap[2], oy + ap[3] + ap[0]); });
C.fillStyle = ac; fR(C, ox - 1.5, oy - 1.5, 3, 3);
}
const P = 5,
tg = [ag.bx + ap[2] - P, bY + ap[0] + ap[3] - ag.a - P, mx(10, ag.w + P * 2), mx(12, ag.h + P * 2)],
fk = !fK || rd ? 1 : dN ? 0.42 : 1 - M.exp(-dt * 20);
fK = true;
for (let j = 0; j < 4; j++) fm[j] += (tg[j] - fm[j]) * fk;
const sn = (q) => rn(q * dp) / dp, fx = sn(fm[0]) + 0.5 / dp, fy = sn(fm[1]) + 0.5 / dp, fw = sn(fm[2]), fh = sn(fm[3]);
C.strokeStyle = CB + '.72)'; C.lineWidth = 1; C.strokeRect(fx, fy, fw, fh);
C.fillStyle = ac;
for (let j = 0; j < 4; j++) fR(C, fx + (j & 1) * fw - 2.25, fy + (j >> 1) * fh - 2.25, 4.5, 4.5);
const md = dN || ab(ap[2]) >= 1 || ab(ap[3]) >= 1, rx = rn(ap[2]), ry = rn(ap[3]),
lb = md ? `${(rx >= 0 ? '+' : '') + rx},${(ry >= 0 ? '+' : '') + ry}` : `${ag.c} · ${rn(ag.w + P * 2)}×${rn(ag.h + P * 2)}`;
C.font = `600 8.5px ${MN}`; C.textBaseline = AL; C.fillStyle = CB + '.9)';
C.fillText(lb, clp(fx, 1.5, mx(1.5, W0 - C.measureText(lb).width - 1.5)), mx(8.5, fy - 4));
const tS = t * 0.001, cp = ag.c.codePointAt(0) || 65;
for (let k = 0; k < 8; k++) {
const s = aI * 97 + cp * 31 + k * 17, sd = k & 3, ut = 0.12 + 0.76 * h01(s + 1), uo = 4.5 + 10.5 * h01(s + 2),
sz = h01(s + 3) > 0.52 ? 3 : 2, p0 = h01(s + 5) * 6.283,
al = 0.15 + 0.46 * (rd ? 0.65 : 0.5 + 0.5 * M.sin(tS * (1.7 + 2.3 * h01(s + 4)) + p0)),
df = rd ? 0 : M.sin(tS * 1.1 + p0) * 1.6,
qx = sd & 1 ? fx + (sd > 1 ? -uo : fw + uo) : fx + fw * ut + df,
qy = sd & 1 ? fy + fh * ut + df : fy + (sd ? fh + uo : -uo);
if (qx >= 1 && qx <= W0 - sz - 1 && qy >= 1 && qy <= H0 - sz - 1) {
C.fillStyle = k & 1 ? `rgba(79,70,229,${al})` : CB + al + ')';
fR(C, rn(qx), rn(qy), sz, sz);
}
}
for (let k = 0; k < 3; k++) {
const an = (rd ? 0.4 : tS * 0.85) + k * 2.094, ox = fx + fw * 0.5 + M.cos(an) * (fw * 0.62 + 8), oy = fy + fh * 0.5 + M.sin(an) * (fh * 0.54 + 6);
if (ox >= 1 && ox <= W0 - 2.5 && oy >= 1 && oy <= H0 - 2.5) { C.fillStyle = CB + '.34)'; fR(C, ox - 0.8, oy - 0.8, 1.7, 1.7); }
}
}
const sl = () => { if (rf) cA(rf); rf = lT = 0; },
lp = (t) => {
rf = 0;
if (dd || D.hidden || !iV) { lT = 0; return; }
drw(t, lT ? clp((t - lT) * 0.001, 0.001, 0.05) : 1 / 60);
lT = t;
if (!iD || kk.length || dN || pN || t < pH || (sO && !rd) || ph.some((p) => p.some((q) => ab(q) > 0.015))) rf = rA(lp);
},
wk = () => {
if (!dd && !D.hidden && iV) {
if (rd && !pN && !dN) drw(nw(), 1 / 60);
else if (!rf) { lT = 0; rf = rA(lp); }
}
};
on(W, 'scroll', () => { boxDirty = true; });
on(W, 'pointermove', (e) => {
if (dd || !iV) return;
if (boxDirty) syncBox();
if (dN && e.pointerId === dP) {
const dx = e.clientX - sx, dy = e.clientY - sy;
mv = M.hypot(dx, dy);
if (!ax && !iM(e)) {
if (ab(dx) < 5 && ab(dy) < 5) return;
ax = ab(dx) >= ab(dy) ? 'x' : 'y';
if (ax === 'y') { dN = false; dI = -1; return; }
}
px = e.clientX - boxL; py = e.clientY - boxT;
if (dI >= 0 && !rd) { ph[dI][2] = clp(dx * 0.72, -20, 20); ph[dI][3] = clp(dy * 0.72, -13, 13); }
wk();
return;
}
if (!iM(e)) return;
const X = e.clientX - boxL, Y = e.clientY - boxT;
if (X >= -44 && X <= boxW + 44 && Y >= -36 && Y <= boxH + 36) { pN = true; px = X; py = Y; wk(); }
else if (pN) { pN = false; if (rd) drw(nw(), 1 / 60); }
});
on(v, 'pointerdown', (e) => {
if (dd || (iM(e) && e.button)) return;
syncBox();
px = e.clientX - boxL; py = e.clientY - boxT;
if (iM(e)) { pN = true; try { v.setPointerCapture(e.pointerId); } catch {} }
else pH = nw() + 1400;
dN = true; dP = e.pointerId; dI = nI(px); sx = e.clientX; sy = e.clientY; mv = 0; ax = iM(e) ? 'xy' : '';
wk();
});
const uP = (e) => {
if (!dN || (e?.pointerId !== void 0 && e.pointerId !== dP)) return;
const hi = dI, tp = mv < 6;
dN = false; dP = null; dI = -1; ax = '';
if (e && !iM(e)) pH = nw() + 1200;
if (tp && hi >= 0) kck(hi, nw());
wk();
};
let rsRaf = 0, lastCW = 0;
const rS = () => {
boxDirty = true;
if (rsRaf) return;
rsRaf = rA(() => {
rsRaf = 0;
if (dd) return;
const cl = gC(), cw = cl?.clientWidth || W.innerWidth || 0;
if (ab(cw - lastCW) < 1 && sg) return;
lastCW = cw;
bld(false); drw(nw(), 1 / 60); wk();
});
};
on(W, 'pointerup', uP);
on(W, 'pointercancel', uP);
on(W, 'resize', rS);
on(D, 'mouseleave', () => { pN = false; });
on(D, 'visibilitychange', () => (D.hidden ? sl() : wk()), false);
if (mq.addEventListener) on(mq, 'change', (ev) => { rd = !!ev.matches; if (rd) { iD = true; sl(); drw(nw(), 1 / 60); } else wk(); }, false);
if (W.IntersectionObserver) {
const io = new IntersectionObserver((es) => { for (const e of es) { iV = e.isIntersecting; boxDirty = true; iV ? wk() : sl(); } }, { threshold: 0.02 });
io.observe(w);
of.push(() => io.disconnect());
}
if (W.ResizeObserver) {
const ro = new ResizeObserver(rS), c = gC();
if (c) ro.observe(c);
of.push(() => ro.disconnect());
}
lastCW = gC()?.clientWidth || W.innerWidth || 0;
bld(true);
drw(nw(), 1 / 60);
wk();
D.fonts?.ready.then(() => { if (!dd) { bld(false); drw(nw(), 1 / 60); wk(); } }).catch(() => {});
const ap = {
text: tx, wrapper: w, canvas: v,
kick(i) { const k = typeof i === 'number' ? clp(rn(i), 0, gl.length - 1) : fI; kck(nI(gl[k]?.x ?? lx), nw()); },
replayIntro() { if (!rd) { iD = iB = false; wk(); } },
refresh() { boxDirty = true; bld(true); drw(nw(), 1 / 60); },
getMetrics: () => ({ cssW: W0, cssH: H0, lineH: lH, fontSize: f0, dpr: dp, baselineY: bY, activeIdx: fI, glyphCount: gl.length, minY: mn(...ph.map((p) => p[0])), peakY: pkY }),
destroy() {
if (!dd) {
dd = true; sl(); of.forEach((f) => f());
delete v.dataset[DT]; delete w.dataset[DT]; pl.delete(ap);
}
}
};
pl.add(ap);
return ap;
}
const mountAll = (r = D) =>
[...new Set([...qsa(r, `[${A1}],.hero-name .en-name`), ...[...qsa(r, `canvas[${A2}]`)].map((e) => e.closest(`.en-name,.rb-tech-text-wrap,[${A1}]`) || e)])]
.map((e) => mount(e))
.filter(Boolean);
W.ZFilmTechText = {
__v12: true,
version: '12.0.0',
mount,
mountAll,
destroyAll: () => [...pl].forEach((i) => i.destroy()),
get instances() { return [...pl]; }
};
W.mountZFilmTechText = mount;
D.readyState === 'loading' ? D.addEventListener('DOMContentLoaded', () => mountAll(D), { once: true }) : mountAll(D);
})();
