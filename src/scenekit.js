// Scene pieces: pointers, a phone, a settings walkthrough, charts. 1080x1920 units, everything from arguments.
import { clamp, lerp, seg, eo } from './anim.js';
import { look, txt, panel, FONT, MONO } from './motion.js';

// ---------- pointer ----------

/** Arrow cursor with its tip at (x, y). click 0..1 draws the click ring. */
export function cursor(cx, x, y, { scale = 1, click = 0 } = {}) {
  cx.save(); cx.translate(x, y);
  ring(cx, click);
  cx.scale(scale, scale);
  cx.beginPath();
  [[0, 0], [0, 78], [19, 61], [33, 94], [50, 87], [36, 55], [61, 55]].forEach(([a, b], i) => i ? cx.lineTo(a, b) : cx.moveTo(a, b));
  cx.closePath();
  outline(cx, '#ffffff');
  cx.restore();
}

/** Pointing hand with the fingertip at (x, y). */
export function hand(cx, x, y, { scale = 1, click = 0, skin = '#ffffff' } = {}) {
  cx.save(); cx.translate(x, y);
  ring(cx, click);
  cx.scale(scale * (1 - 0.06 * Math.sin(Math.PI * clamp(click * 2))), scale);
  cx.beginPath();
  cx.moveTo(-11, 11); cx.arcTo(-11, 0, 0, 0, 11); cx.arcTo(11, 0, 11, 11, 11);
  cx.lineTo(11, 48); cx.quadraticCurveTo(22, 40, 30, 52); cx.quadraticCurveTo(42, 45, 49, 57);
  cx.quadraticCurveTo(62, 52, 64, 68); cx.lineTo(62, 98); cx.quadraticCurveTo(58, 122, 42, 130);
  cx.lineTo(42, 142); cx.lineTo(-6, 142); cx.lineTo(-8, 128);
  cx.quadraticCurveTo(-30, 102, -42, 80); cx.quadraticCurveTo(-44, 64, -28, 68); cx.lineTo(-11, 84);
  cx.closePath();
  outline(cx, skin);
  cx.restore();
}

function ring(cx, click) {
  if (click <= 0 || click >= 1) return;
  cx.strokeStyle = look.accent; cx.globalAlpha = 1 - click; cx.lineWidth = 6;
  cx.beginPath(); cx.arc(0, 0, 18 + click * 56, 0, 7); cx.stroke(); cx.globalAlpha = 1;
}

function outline(cx, fill) {
  cx.lineJoin = cx.lineCap = 'round';
  cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 14; cx.shadowOffsetY = 6;
  cx.fillStyle = fill; cx.fill();
  cx.shadowColor = 'transparent'; cx.strokeStyle = '#111111'; cx.lineWidth = 5; cx.stroke();
}

// ---------- props ----------

/** Keyboard from above, centred on (x, y). lit = index of the highlighted key. */
export function keyboard(cx, x, y, { w = 940, lit = -1, color = '#1b2127', key = '#2a323b' } = {}) {
  const rows = [['QWERTYUIOP', 0], ['ASDFGHJKL', 0.5], ['ZXCVBNM', 1.5]];
  const u = (w - 48) / 10, h = u * 4 + 48;
  cx.save(); cx.translate(x - w / 2, y - h / 2);
  panel(cx, 0, 0, w, h, { fill: color, r: 28, shadow: 40 });
  let n = 0;
  const cap = (kx, ky, kw, label) => {
    cx.fillStyle = n++ === lit ? look.accent : key;
    cx.beginPath(); cx.roundRect(kx + 5, ky + 5, kw - 10, u - 10, 12); cx.fill();
    if (label) txt(cx, label, kx + kw / 2, ky + u / 2, u * 0.34, '#e8edf2', { font: MONO });
  };
  rows.forEach(([chars, off], r) => [...chars].forEach((c, i) => cap(24 + (i + off) * u, 24 + r * u, u, c)));
  cap(24 + 2.5 * u, 24 + 3 * u, 5 * u, '');
  cx.restore();
}

// ---------- layouts ----------

/** Phone frame. draw(w, h) paints the screen; (0,0) is its top-left. */
export function phone(cx, x, y, w, draw, { ratio = 2.05, screen = look.card } = {}) {
  const h = w * ratio, r = w * 0.13, b = w * 0.028;
  cx.save(); cx.translate(x - w / 2, y - h / 2);
  panel(cx, 0, 0, w, h, { fill: '#0a0a0c', stroke: '#4a4d55', r, shadow: 70 });
  cx.beginPath(); cx.roundRect(b, b, w - 2 * b, h - 2 * b, r - b); cx.fillStyle = screen; cx.fill(); cx.clip();
  cx.translate(b, b); draw(w - 2 * b, h - 2 * b);
  cx.fillStyle = '#000'; cx.beginPath(); cx.roundRect((w - 2 * b) / 2 - w * 0.15, w * 0.035, w * 0.3, w * 0.075, w * 0.04); cx.fill();
  cx.restore();
}

/** Settings walkthrough: as p goes 0..rows.length the pointer moves to each row and clicks it.
 *  rows: [{label, sub, toggle}] */
export function settings(cx, x, y, w, title, rows, p, { pointer = hand } = {}) {
  const rh = 150, h = 130 + rows.length * rh;
  cx.save(); cx.translate(x - w / 2, y - h / 2);
  panel(cx, 0, 0, w, h);
  txt(cx, title, 44, 68, 48, look.ink, { align: 'left', max: w - 88 });
  const step = clamp(Math.floor(p), 0, rows.length - 1), f = clamp(p - step);
  rows.forEach((row, i) => {
    const top = 130 + i * rh, done = p >= i + 0.75, on = i === step && p < rows.length;
    cx.fillStyle = on ? look.accent + '33' : 'transparent';
    cx.beginPath(); cx.roundRect(18, top + 6, w - 36, rh - 12, 24); cx.fill();
    txt(cx, row.label, 44, top + rh / 2 - (row.sub ? 22 : 0), 40, look.ink, { align: 'left', max: w - 250 });
    if (row.sub) txt(cx, row.sub, 44, top + rh / 2 + 30, 28, look.dim, { align: 'left', font: MONO, max: w - 250 });
    if (row.toggle) {
      cx.fillStyle = done ? look.good : look.track; cx.beginPath(); cx.roundRect(w - 164, top + rh / 2 - 30, 112, 60, 30); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(w - 134 + (done ? 52 : 0), top + rh / 2, 24, 0, 7); cx.fill();
    } else txt(cx, done ? '✓' : '›', w - 80, top + rh / 2, 64, done ? look.good : look.dim);
  });
  if (p < rows.length) {
    const from = step === 0 ? h + 60 : 130 + (step - 0.5) * rh, to = 130 + (step + 0.5) * rh;
    pointer(cx, w - 108, lerp(from, to, eo(seg(f, 0, 0.6))), { click: seg(f, 0.65, 0.95) });
  }
  cx.restore();
}

/** Edge-to-edge line chart that draws itself. Give a source, or label it an illustration. */
export function chartCloseup(cx, data, p, { x = 0, y = 620, w = 1080, h = 900, color = look.good, label = '', source = '', px = 110 } = {}) {
  const lo = Math.min(...data), hi = Math.max(...data), span = hi - lo || 1;
  const pts = data.map((v, i) => [x + i / Math.max(1, data.length - 1) * w, y + h - (v - lo) / span * h * 0.85]);
  const at = clamp(p) * (pts.length - 1), i = Math.floor(at), k = at - i, next = pts[Math.min(i + 1, pts.length - 1)];
  const tip = [lerp(pts[i][0], next[0], k), lerp(pts[i][1], next[1], k)];
  cx.save();
  cx.beginPath(); cx.moveTo(...pts[0]); pts.slice(1, i + 1).forEach(q => cx.lineTo(...q)); cx.lineTo(...tip);
  cx.lineWidth = 12; cx.lineJoin = 'round'; cx.strokeStyle = color; cx.stroke();
  cx.lineTo(tip[0], y + h); cx.lineTo(x, y + h); cx.closePath(); cx.globalAlpha = 0.18; cx.fillStyle = color; cx.fill(); cx.globalAlpha = 1;
  cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(...tip, 18, 0, 7); cx.fill();
  if (label) txt(cx, label, x + w / 2, y - 90, px, look.ink, { max: w - 80 });
  if (source) txt(cx, source, x + w / 2, y + h + 60, 32, look.dim, { font: MONO });
  cx.restore();
}

/** Camera push: zoom fn towards (fx, fy) as p goes 0..1. */
export function cameraPush(cx, p, fn, { fx = 540, fy = 960, from = 1, to = 1.6 } = {}) {
  const k = lerp(from, to, eo(clamp(p)));
  cx.save(); cx.translate(fx, fy); cx.scale(k, k); cx.translate(-fx, -fy); fn(); cx.restore();
}

export { FONT, MONO };
