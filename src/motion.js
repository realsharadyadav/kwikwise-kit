// Motion primitives for a 2D canvas. Everything is a pure function of time t (no Math.random), so every render is identical.
// Units are a 1080x1920 grid; set your own scale first: cx.setTransform(S,0,0,S,0,0).
import { clamp, lerp, seg, eo, eio, back, hash, TAU } from './anim.js';

export const FONT = '"Arial Black","Helvetica Neue",Impact,sans-serif';
export const MONO = 'Menlo,Consolas,"DejaVu Sans Mono",monospace';

/** Three looks: 'dark' (default), 'cream' and 'light'. Call useLook('cream') before drawing.
 *  `colors` gives each scene its own [strong, pastel, pastel] in turn. */
export const LOOKS = {
  dark: { ground: '#0c0908', ink: '#FFF7ED', dim: '#C4B5A0', card: '#17120f', accent: '#F97316', hot: '#FB7185', good: '#7CFC9A', alarm: '#ff6b6b',
    edge: 'rgba(255,255,255,.12)', shade: 'rgba(0,0,0,.6)', sheen: 'rgba(255,255,255,.09)', dust: '#fff', grid: 0.4, rays: 0.14,
    clear: 'rgba(0,0,0,0)', vignette: 'rgba(0,0,0,.72)', capEdge: 'rgba(0,0,0,.8)', capOn: '#140d08', track: 'rgba(255,255,255,.1)', glow: true },
  cream: { ground: '#F5EDDC', ink: '#241A12', dim: '#6F6050', card: '#FFFBF2', accent: '#C94F08', hot: '#BE2F59', good: '#137A39', alarm: '#dc2626',
    edge: 'rgba(80,55,30,.16)', shade: 'rgba(110,80,45,.28)', sheen: 'rgba(255,255,255,.5)', dust: '#8a6d4b', grid: 0.75, rays: 0.3,
    clear: 'rgba(130,95,55,0)', vignette: 'rgba(130,95,55,.22)', capEdge: 'rgba(255,251,242,.95)', capOn: '#fff', track: 'rgba(60,40,20,.1)', glow: false },
  light: { ground: '#FFFFFF', ink: '#20235A', dim: '#747AA6', card: '#FFFFFF', accent: '#6C6BFF', hot: '#FF6F9F', good: '#17B890', alarm: '#FF6B6B',
    edge: 'rgba(90,100,190,.14)', shade: 'rgba(90,100,190,.26)', sheen: 'rgba(255,255,255,.7)', dust: '#A9B0E8', grid: 0, rays: 0,
    clear: 'rgba(255,255,255,0)', vignette: 'rgba(255,255,255,0)', capEdge: '#fff', capOn: '#fff', track: 'rgba(90,100,190,.13)', glow: false,
    colors: [['#6C6BFF', '#DAD9FF', '#FFDCEB'], ['#FF6F9F', '#FFD9E6', '#DCE9FF'], ['#12B5A6', '#CFF5EE', '#E3DEFF'],
      ['#3D9BFF', '#D3E9FF', '#FFE0EC'], ['#9A5CFF', '#E9DBFF', '#D2F4F0'], ['#FF7A66', '#FFDED8', '#DAE6FF']] },
};
export let look = LOOKS.dark;
export const useLook = (name, over = {}) => (look = { ...(LOOKS[name] || LOOKS.dark), ...over });

/** Under-damped spring 0→1 with a slight overshoot. t = seconds since the start. */
export const pop = (t, freq = 2.4, damp = 7) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(TAU * freq * t * 0.8));

/** Camera shake after an impact: [dx, dy]. */
export function shake(t, at, amp = 22, dur = 0.3) {
  const k = (t - at) / dur;
  if (k < 0 || k >= 1) return [0, 0];
  const f = Math.floor(t * 30), a = amp * (1 - k) * (1 - k);
  return [(hash(f) - 0.5) * 2 * a, (hash(f + 77) - 0.5) * 2 * a];
}

export function txt(cx, str, x, y, px, color, { align = 'center', font = FONT, alpha = 1, max = 1000, glow = 0 } = {}) {
  cx.save();
  cx.globalAlpha *= alpha; cx.font = `${px}px ${font}`; cx.fillStyle = color; cx.textAlign = align; cx.textBaseline = 'middle';
  if (glow && look.glow) { cx.shadowColor = color; cx.shadowBlur = glow; }
  cx.fillText(str, x, y, max);
  cx.restore();
}

export function panel(cx, x, y, w, h, { fill = look.card, stroke = look.edge, r = 36, shadow = 60, glow } = {}) {
  cx.save();
  cx.beginPath(); cx.roundRect(x, y, w, h, r);
  cx.shadowColor = glow || look.shade; cx.shadowBlur = shadow; cx.shadowOffsetY = glow ? 0 : shadow * 0.45;
  cx.fillStyle = fill; cx.fill();
  cx.shadowColor = 'transparent';
  const g = cx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, look.sheen); g.addColorStop(0.45, 'rgba(255,255,255,0)');
  cx.fillStyle = g; cx.fill();
  cx.lineWidth = 2; cx.strokeStyle = stroke; cx.stroke();
  cx.restore();
}

let reads;
/** How to open a 2D canvas that will be copied or recorded. Where the browser cannot read a canvas back from the graphics card (seen in Safari on a virtual Mac), it is kept off the card: without that, cards come out empty and a recording has no picture. */
export function copyable() {
  if (reads === undefined) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 1080; c.height = 400; x.fillRect(0, 0, 9, 9);
    try { x.getImageData(0, 0, 9, 9); reads = true; } catch { reads = false; }
  }
  return reads ? undefined : { willReadFrequently: true };
}

/** Offscreen sprite: draw once, then reuse in tilt() and particles(). */
export function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', copyable()), w, h);
  return c;
}

/** Fake-3D tilt of a sprite, centred on (x, y). ry turns left-right, rx leans back and forth. Radians. */
export function tilt(cx, img, x, y, { rx = 0, ry = 0, scale = 1, focal = 1600, strips = 90 } = {}) {
  const w = img.width, h = img.height;
  const vertical = Math.abs(ry) >= Math.abs(rx);
  const a = vertical ? ry : rx, len = vertical ? w : h, step = len / strips;
  const proj = u => { const d = (u - len / 2); const k = focal / (focal + d * Math.sin(a)); return [d * Math.cos(a) * k, k]; };
  for (let i = 0; i < strips; i++) {
    const [p0, k0] = proj(i * step), [p1] = proj((i + 1) * step);
    if (vertical) cx.drawImage(img, i * step, 0, step, h, x + p0 * scale, y - h * k0 * scale / 2, (p1 - p0) * scale + 1, h * k0 * scale);
    else cx.drawImage(img, 0, i * step, w, step, x - w * k0 * scale / 2, y + p0 * scale, w * k0 * scale, (p1 - p0) * scale + 1);
  }
}

/** Sprite pixels → particles. */
export function particles(img, gap = 9) {
  const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data, out = [];
  for (let y = 0; y < img.height; y += gap) for (let x = 0; x < img.width; x += gap) {
    const i = (y * img.width + x) * 4;
    if (d[i + 3] > 140) out.push({ x: x - img.width / 2, y: y - img.height / 2, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, s: gap * 0.92, n: out.length });
  }
  return out;
}

/** p 0 = scattered, 1 = assembled into the word. Run p from 1 to 0 to shatter it. */
export function swarm(cx, pts, x, y, p, { spread = 900 } = {}) {
  for (const q of pts) {
    const delay = hash(q.n) * 0.35, k = eio(clamp((p - delay) / (1 - 0.35)));
    const a = hash(q.n + 9) * TAU, r = (0.25 + hash(q.n + 3)) * spread, z = 1 + (1 - k) * (hash(q.n + 5) * 2.2 - 0.6);
    const px = x + lerp(Math.cos(a) * r, q.x, k), py = y + lerp(Math.sin(a) * r, q.y, k);
    cx.globalAlpha = lerp(0.25, 1, k); cx.fillStyle = q.c;
    cx.fillRect(px, py, q.s * z, q.s * z);
  }
  cx.globalAlpha = 1;
}

/** Rolling odometer digits. p 0→1. Non-digits (commas, %, $) stay still. */
export function odometer(cx, str, x, y, px, color, p, { font = FONT } = {}) {
  cx.save();
  cx.font = `${px}px ${font}`; cx.textBaseline = 'middle'; cx.textAlign = 'center';
  const widths = [...str].map(c => cx.measureText(c).width);
  let left = x - widths.reduce((a, b) => a + b, 0) / 2;
  const h = px * 1.05;
  [...str].forEach((c, i) => {
    const w = widths[i];
    cx.save(); cx.beginPath(); cx.rect(left - 4, y - h / 2, w + 8, h); cx.clip();
    cx.fillStyle = color;
    if (/\d/.test(c)) {
      const k = eo(clamp((p - i * 0.04) / 0.7)), turns = (2 + i) * 10 + Number(c), at = turns * k;
      for (const n of [Math.floor(at), Math.floor(at) + 1]) cx.fillText(String(n % 10), left + w / 2, y + (n - at) * h);
    } else cx.fillText(c, left + w / 2, y);
    cx.restore();
    left += w;
  });
  cx.restore();
}

/** A glowing line that draws itself with p, with a bright dot at its head. */
export function trace(cx, pts, p, color, width = 8) {
  if (p <= 0) return;
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let rest = lens.reduce((a, b) => a + b, 0) * clamp(p), end = pts[0];
  cx.save();
  cx.strokeStyle = color; cx.lineWidth = width; cx.lineCap = cx.lineJoin = 'round'; cx.shadowColor = color; cx.shadowBlur = 28;
  cx.beginPath(); cx.moveTo(...pts[0]);
  for (let i = 0; i < lens.length && rest > 0; i++) {
    const k = Math.min(1, rest / lens[i]);
    end = [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)];
    cx.lineTo(...end); rest -= lens[i];
  }
  cx.stroke();
  cx.beginPath(); cx.arc(end[0], end[1], width * 1.3, 0, TAU); cx.fillStyle = '#fff'; cx.fill();
  cx.restore();
}

/** A tick that draws itself. */
export function tick(cx, x, y, r, p, color) {
  const k = pop(p);
  if (p <= 0) return;
  cx.save(); cx.translate(x, y); cx.scale(k, k);
  cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.fillStyle = color; cx.shadowColor = color; cx.shadowBlur = 30; cx.fill();
  cx.restore();
  trace(cx, [[x - r * 0.45, y], [x - r * 0.1, y + r * 0.35], [x + r * 0.5, y - r * 0.35]], seg(p, 0.08, 0.3), '#fff', r * 0.18);
}

/** Background with depth: moving perspective floor, rising dust, vignette. */
export function stage(cx, t, { ground = look.ground, accent = look.accent, W = 1080, H = 1920 } = {}) {
  cx.fillStyle = ground; cx.fillRect(0, 0, W, H);
  const R = Math.max(W, H), glow = cx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, R * 0.55);
  glow.addColorStop(0, accent + '4a'); glow.addColorStop(1, accent + '00');
  cx.fillStyle = glow; cx.fillRect(0, 0, W, H);
  const hz = H * 0.6;
  cx.save(); cx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {                       // floor lines coming at you
    const z = ((i - t * 1.4) % 16 + 16) % 16 + 1, y = hz + 1500 / z;
    cx.strokeStyle = accent; cx.globalAlpha = clamp(1.4 / z) * look.grid;
    cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke();
  }
  for (let i = -8; i <= 8; i++) {
    cx.globalAlpha = look.rays;
    cx.beginPath(); cx.moveTo(W / 2 + i * 22, hz); cx.lineTo(W / 2 + i * 300, H); cx.stroke();
  }
  for (let i = 0; i < 70; i++) {                       // dust at three depths
    const z = 0.35 + hash(i) * 1.3, x = (hash(i + 1) * W + Math.sin(t * 0.3 + i) * 30) % W;
    const y = ((hash(i + 2) * H - t * 40 * z) % H + H) % H;
    cx.globalAlpha = 0.1 + 0.25 * hash(i + 4); cx.fillStyle = i % 5 ? look.dust : accent;
    cx.beginPath(); cx.arc(x, y, 1.5 + 2.5 * z, 0, TAU); cx.fill();
  }
  cx.restore();
  const v = cx.createRadialGradient(W / 2, H / 2, R * 0.28, W / 2, H / 2, R * 0.68);
  v.addColorStop(0, look.clear); v.addColorStop(1, look.vignette);
  cx.fillStyle = v; cx.fillRect(0, 0, W, H);
}

/** Constant slow push inside a scene plus a zoom punch on the cut. Draw the scene inside fn. */
export function shot(cx, local, len, fn, { cxp = 540, cyp = 880, push = 0.07 } = {}) {
  const enter = eo(seg(local, 0, 0.22)), exit = seg(local, len - 0.12, len);
  const k = lerp(1.22, 1, enter) * (1 + push * clamp(local / len)) * (1 + 0.16 * exit * exit);
  cx.save();
  cx.globalAlpha = Math.min(1, 0.25 + enter) * (1 - 0.6 * exit);
  cx.translate(cxp, cyp); cx.scale(k, k); cx.translate(-cxp, -cyp);
  fn();
  cx.restore();
}

/** Word-by-word captions, the spoken word boxed. words: [{w,t0,t1}] for one scene. */
export function captions(cx, words, t, { x: mid = 540, max = 960, y = 1440, px = 62, ink = look.ink, accent = look.accent, size = 3 } = {}) {
  let i = words.findLastIndex(w => w.t0 <= t);
  if (i < 0) i = 0;
  const from = Math.floor(i / size) * size, group = words.slice(from, from + size);
  cx.save(); cx.font = `${px}px ${FONT}`; cx.textBaseline = 'middle';
  const sp = px * 0.52, ws = group.map(w => cx.measureText(w.w.toUpperCase()).width);
  const total = ws.reduce((a, b) => a + b, 0) + sp * (group.length - 1), k = Math.min(1, max / total);
  cx.translate(mid, y); cx.scale(k, k);
  let x = -total / 2;
  group.forEach((w, j) => {
    const on = from + j === i;
    if (on) {
      const g = pop(t - w.t0, 3, 12), pad = 14 * g;
      cx.save(); cx.fillStyle = accent; cx.shadowColor = accent; cx.shadowBlur = 24;
      cx.beginPath(); cx.roundRect(x - pad, -px * 0.62, ws[j] + pad * 2, px * 1.24, 12); cx.fill(); cx.restore();
      cx.fillStyle = '#fff';
      for (const [hx, hy] of [[x - pad, -px * 0.62], [x + ws[j] + pad, -px * 0.62], [x - pad, px * 0.62], [x + ws[j] + pad, px * 0.62]]) { cx.beginPath(); cx.arc(hx, hy, 7, 0, TAU); cx.fill(); }
    }
    cx.lineWidth = 10; cx.strokeStyle = look.capEdge;
    if (!on) cx.strokeText(w.w.toUpperCase(), x, 0);
    cx.fillStyle = on ? look.capOn : ink; cx.fillText(w.w.toUpperCase(), x, 0);
    x += ws[j] + sp;
  });
  cx.restore();
}

export { clamp, lerp, seg, eo, eio, back, hash, TAU };
