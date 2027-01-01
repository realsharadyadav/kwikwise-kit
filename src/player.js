// Turns a script into frames: draw(t) paints the picture at second t. Same script, same t, same pixels.
import { LOOKS, look, useLook, stage, shot, captions, pop, shake, txt, panel, sprite, tilt, particles, swarm, odometer, tick, FONT, MONO,
  clamp, lerp, seg, eo } from './motion.js';
import { settings, chartCloseup } from './scenekit.js';
import { codeKit } from './codekit.js';
import { W, H, problems, timeline } from './script.js';

/** Break text into lines that fit, at the largest size that keeps it within maxLines. */
function fit(cx, text, maxW, { px = 150, min = 48, maxLines = 4, font = FONT } = {}) {
  const words = String(text).split(/\s+/);
  for (; ; px -= 6) {
    cx.font = `${px}px ${font}`;
    const lines = [];
    for (const w of words) {
      const joined = lines.length ? `${lines.at(-1)} ${w}` : w;
      if (lines.length && cx.measureText(joined).width <= maxW) lines[lines.length - 1] = joined; else lines.push(w);
    }
    if (px <= min || (lines.length <= maxLines && lines.every(l => cx.measureText(l).width <= maxW))) return { lines, px };
  }
}

function lines(cx, block, x, y, color, opts = {}) {
  const lh = block.px * 1.14, top = y - (block.lines.length - 1) * lh / 2;
  block.lines.forEach((l, i) => txt(cx, l, x, top + i * lh, block.px, typeof color === 'function' ? color(i) : color, opts));
  return top + block.lines.length * lh;
}

function heading(cx, text, y, t) {
  const k = pop(t);
  cx.save(); cx.translate(W / 2, y); cx.scale(k, k);
  lines(cx, fit(cx, text, 940, { px: 92, maxLines: 2 }), 0, 0, look.ink);
  cx.restore();
}

/** The colours of scene i. Looks without `colors` use their accent everywhere. */
const hue = i => (look.colors ? look.colors[i % look.colors.length] : [look.accent, look.accent + '33', look.accent + '33']);

/** The light look's background: drifting pastels and a few floating shapes. */
function pastel(cx, t, [main, a, b]) {
  cx.fillStyle = look.ground; cx.fillRect(0, 0, W, H);
  const blob = (x, y, r, c) => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(0.45, c + 'B0'); g.addColorStop(1, c + '00'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); };
  blob(120 + Math.sin(t * 0.7) * 130, 260 + Math.cos(t * 0.6) * 110, 1000, a);
  blob(1000 + Math.cos(t * 0.5) * 130, 1640 + Math.sin(t * 0.8) * 120, 1050, b);
  blob(1040 + Math.sin(t * 0.4) * 90, 520, 560, '#E4F6FF');
  const shapes = [[120, 190, 42, 0], [960, 180, 32, 1], [90, 1560, 40, 1], [960, 1500, 60, 0], [820, 1720, 26, 2], [250, 1740, 30, 2], [1000, 960, 22, 2], [60, 960, 24, 2]];
  shapes.forEach(([x, y, s, kind], i) => {
    cx.save(); cx.translate(x + Math.sin(t * 0.9 + i * 2) * 22, y + Math.cos(t * 1.1 + i) * 30); cx.rotate(t * 0.5 + i); cx.globalAlpha = 0.5;
    cx.strokeStyle = cx.fillStyle = hue(i)[0]; cx.lineWidth = 10; cx.beginPath();
    if (kind === 0) { cx.arc(0, 0, s, 0, 7); cx.stroke(); } else if (kind === 1) { cx.roundRect(-s, -s, s * 2, s * 2, 18); cx.stroke(); } else { cx.arc(0, 0, s * 0.6, 0, 7); cx.fill(); }
    cx.restore();
  });
}
/** Two soft sheets sweep up over each cut. k 0→1→2: covering, covered, leaving. */
function sweep(cx, k, colors) {
  colors.forEach((c, i) => {
    const p = clamp(k * 1.25 - (k < 1 ? i * 0.25 : (1 - i) * 0.25), 0, 2), top = p < 1 ? H + 160 - (H + 320) * eo(p) : -160, bottom = p < 1 ? H + 200 : H + 160 - (H + 340) * eo(p - 1);
    if (p <= 0 || p >= 2) return;
    cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, top); cx.quadraticCurveTo(W / 2, top - 130, W, top); cx.lineTo(W, bottom); cx.quadraticCurveTo(W / 2, bottom - 130, 0, bottom); cx.fill();
  });
}

/** Where a framed photo sits; captions start near y 1450. */
const photoBox = s => (s.sub && s.words.length ? { cy: s.title ? 850 : 790, maxH: 740 } : { cy: 920 - (s.sub ? 40 : 0) - (s.title ? 0 : 60), maxH: s.sub ? 820 : 920 });

const DRAW = {
  chat(cx, s, t, art) {
    const inn = eo(seg(t, 0, 0.35)), k = Math.min(1, 1000 / art.height), each = Math.min(1.1, (s.len - 1) / s.messages.length);
    cx.save(); cx.globalAlpha *= inn;
    panel(cx, 60, 270, 960, 150, { r: 44, shadow: 30 });
    cx.fillStyle = look.accent; cx.beginPath(); cx.arc(150, 345, 46, 0, 7); cx.fill();
    txt(cx, [...s.name][0].toUpperCase(), 150, 347, 46, '#FFFFFF');
    txt(cx, s.name, 225, 345, 50, look.ink, { align: 'left', max: 740 });
    cx.restore();
    cx.save(); cx.translate(W / 2, 460); cx.scale(k, k); cx.translate(-W / 2, 0);
    art.bubbles.forEach((b, i) => {
      const at = 0.35 + i * each, mine = s.messages[i].from === 'me', x = mine ? 1020 - b.w : 60, wait = mine ? 0 : Math.min(0.5, each * 0.5);
      if (t < at) return;
      if (t < at + wait) {                                             // "typing…" before their reply
        panel(cx, 60, b.y, 170, 92, { r: 40, shadow: 20 });
        for (let d = 0; d < 3; d++) { cx.fillStyle = look.dim; cx.beginPath(); cx.arc(108 + d * 37, b.y + 46 - Math.max(0, Math.sin(t * 9 - d)) * 12, 10, 0, 7); cx.fill(); }
        return;
      }
      const p = pop(t - at - wait, 2.4, 9);
      cx.save(); cx.translate(mine ? 1020 : 60, b.y + b.h); cx.scale(p, p); cx.translate(mine ? -1020 : -60, -b.y - b.h);
      panel(cx, x, b.y, b.w, b.h, { r: 40, shadow: 20, ...(mine && { fill: look.accent, stroke: 'transparent' }) });
      lines(cx, b.block, x + 42, b.y + b.h / 2, mine ? '#FFFFFF' : look.ink, { align: 'left' });
      cx.restore();
    });
    cx.restore();
  },
  quiz(cx, s, t) {
    const reveal = s.len * 0.66, left = clamp(1 - (t - 0.4) / (reveal - 0.4)), shown = t >= reveal;
    lines(cx, fit(cx, s.question, 940, { px: 88, min: 44, maxLines: 3 }), W / 2, 400, look.ink, { alpha: seg(t, 0, 0.3) });
    const gap = Math.min(165, 660 / s.options.length);
    s.options.forEach((o, i) => {
      const k = eo(seg(t, 0.25 + i * 0.1, 0.6 + i * 0.1)), y = 660 + i * gap, right = i + 1 === s.answer, hit = shown && right ? 1 + 0.05 * Math.max(0, 1 - (t - reveal) * 4) : 1;
      cx.save(); cx.globalAlpha *= k * (shown && !right ? 0.35 : 1); cx.translate(W / 2 + (1 - k) * 220, y); cx.scale(hit, hit);
      panel(cx, -470, -62, 940, 124, { r: 34, shadow: 26, ...(shown && right && { fill: look.good, stroke: 'transparent' }) });
      const ink = shown && right ? (look === LOOKS.dark || look.glow ? '#0c1a10' : '#FFFFFF') : look.ink;
      txt(cx, 'ABCD'[i], -405, 0, 50, shown && right ? ink : look.accent); txt(cx, o, -340, 0, 48, ink, { align: 'left', max: 760 });
      cx.restore();
    });
    const y = 660 + (s.options.length - 1) * gap + 165;
    if (shown) return;
    cx.save(); cx.globalAlpha *= seg(t, 0.3, 0.6); cx.lineWidth = 14; cx.lineCap = 'round';
    cx.strokeStyle = look.track; cx.beginPath(); cx.arc(W / 2, y, 58, 0, Math.PI * 2); cx.stroke();
    cx.strokeStyle = look.accent; cx.beginPath(); cx.arc(W / 2, y, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); cx.stroke();
    txt(cx, String(Math.max(1, Math.ceil(left * Math.min(3, Math.ceil(reveal))))), W / 2, y + 2, 54, look.ink);
    cx.restore();
  },
  versus(cx, s, t) {
    if (s.title) heading(cx, s.title, 350, t);
    const won = s.winner ? eo(seg(t, s.len * 0.62, s.len * 0.62 + 0.35)) : 0, rows = Math.max(s.left.points?.length || 0, s.right.points?.length || 0), h = 250 + rows * 130, top = 900 - h / 2;
    ['left', 'right'].forEach((name, i) => {
      const o = s[name], k = eo(seg(t, 0.1, 0.55)), best = s.winner === name, x = i ? 558 : 52;
      cx.save(); cx.translate((i ? 1 : -1) * (1 - k) * 560, 0); cx.globalAlpha *= s.winner && !best ? 1 - won * 0.55 : 1;
      const z = best ? 1 + won * 0.04 : 1; cx.translate(x + 235, top + h / 2); cx.scale(z, z); cx.translate(-235, -h / 2);
      panel(cx, 0, 0, 470, h, { r: 44, shadow: 40 });
      if (best && won) { cx.save(); cx.globalAlpha *= won; cx.strokeStyle = look.good; cx.lineWidth = 10; cx.beginPath(); cx.roundRect(0, 0, 470, h, 44); cx.stroke(); cx.restore(); }
      lines(cx, fit(cx, o.name, 400, { px: 72, min: 34, maxLines: 2 }), 235, 120, i ? (look.hot === look.accent ? look.good : look.hot) : look.accent);
      (o.points || []).forEach((p, j) => lines(cx, fit(cx, p, 410, { px: 40, min: 24, maxLines: 2 }), 235, 275 + j * 130, look.ink, { alpha: seg(t, 0.6 + j * 0.25, 0.85 + j * 0.25) }));
      cx.restore();
    });
    const k = pop(t - 0.45) * (1 - won);
    if (k > 0) { cx.save(); cx.translate(W / 2, top + 20); cx.scale(k, k); cx.fillStyle = look.ink; cx.beginPath(); cx.arc(0, 0, 74, 0, 7); cx.fill(); txt(cx, 'VS', 0, 2, 54, look.ground); cx.restore(); }
  },
  quote(cx, s, t) {
    const block = fit(cx, s.text, 900, { px: 112, min: 50, maxLines: 6 }), total = block.lines.reduce((n, l) => n + l.split(' ').length, 0), pace = Math.min(0.28, (s.len - 1.2) / total), lh = block.px * 1.18, top = 860 - (block.lines.length - 1) * lh / 2;
    const k = pop(t);
    cx.save(); cx.translate(W / 2, top - block.px / 2 - 90); cx.scale(k, k); txt(cx, '\u201C', 0, 70, 280, look.accent); cx.restore();
    cx.font = `${block.px}px ${FONT}`;
    const space = cx.measureText(' ').width;
    let n = 0;
    block.lines.forEach((l, i) => {
      cx.font = `${block.px}px ${FONT}`;
      let x = W / 2 - cx.measureText(l).width / 2;
      for (const w of l.split(' ')) {
        cx.font = `${block.px}px ${FONT}`;
        const wide = cx.measureText(w).width, p = eo(seg(t, 0.25 + n * pace, 0.55 + n * pace)); n++;
        if (p > 0) txt(cx, w, x + wide / 2, top + i * lh + (1 - p) * 40, block.px, look.ink, { alpha: p });
        x += wide + space;
      }
    });
    if (s.by) txt(cx, `\u2014 ${s.by}`, W / 2, top + (block.lines.length - 1) * lh + block.px / 2 + 90, 48, look.accent, { font: MONO, alpha: seg(t, 0.4 + total * pace, 0.7 + total * pace), max: 900 });
  },
  photo(cx, s, t, art) {
    if (s.frame === 'full') {
      const k = 1 + 0.12 * clamp(t / s.len), w = W * k, h = H * k;
      cx.drawImage(art.img, (W - w) / 2, (H - h) / 2, w, h);
      for (const [y0, y1, a] of [[0, 360, 0.5], [H, 700, 0.85]]) {
        const g = cx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, `rgba(8,8,16,${a})`); g.addColorStop(1, 'rgba(8,8,16,0)');
        cx.fillStyle = g; cx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
      }
      const up = eo(seg(t, 0.15, 0.6)), lift = s.words.length ? 90 : 0;       // captions go below
      if (s.title) lines(cx, fit(cx, s.title, 920, { px: 124, maxLines: 2 }), W / 2, 1210 - lift + (1 - up) * 80, '#FFFFFF', { alpha: up });
      if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 46, min: 28, maxLines: 1, font: MONO }), W / 2, 1395 - lift, '#FFFFFF', { font: MONO, alpha: seg(t, 0.5, 0.8) });
      return;
    }
    const { cy } = photoBox(s), turn = lerp(s.frame === 'phone' ? 1.2 : -1.2, 0, eo(seg(t, 0, 0.8))) + Math.sin(t * 1.3) * 0.1;
    tilt(cx, art.img, W / 2, cy + Math.sin(t * 1.7) * 10, { ry: turn, scale: lerp(0.7, 1, eo(seg(t, 0, 0.6))) });
    if (s.title) heading(cx, s.title, 330, t - 0.15);
    if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 44, min: 26, maxLines: 1, font: MONO }), W / 2, cy + art.img.height / 2 + 25, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9) });
  },
  swap(cx, s, t) {
    heading(cx, s.title, 330, t);
    const each = (s.len - 0.5) / s.swaps.length, i = clamp(Math.floor((t - 0.3) / each), 0, s.swaps.length - 1), at = t - 0.3 - i * each, word = s.swaps[i], c = hue(i + 1);
    const mono = Math.min(46, 940 / word.length), [cy, half] = s.words.length ? [1150, 240] : [1210, 310];   // leaves room for captions
    const inn = eo(seg(t, 0.1, 0.5)), typed = word.slice(0, Math.ceil(word.length * seg(at, 0, 0.35)));
    cx.save(); cx.globalAlpha = inn; cx.translate(0, (1 - inn) * 120);
    panel(cx, 70, 450, 940, 330, { r: 40, shadow: 40 });
    ['#FF8FA9', '#8FC4FF', '#7FE0CC'].forEach((d, n) => { cx.fillStyle = d; cx.beginPath(); cx.arc(125 + n * 44, 505, 13, 0, 7); cx.fill(); });
    txt(cx, 'video.json', 950, 505, 30, look.dim, { font: MONO, align: 'right' });
    txt(cx, '"type": "title",', 120, 600, 46, look.dim, { font: MONO, align: 'left' });
    cx.fillStyle = c[1]; cx.beginPath(); cx.roundRect(96, 648, 888, 88, 22); cx.fill();
    txt(cx, '"text": "', 120, 692, 46, look.dim, { font: MONO, align: 'left' });
    cx.font = `46px ${MONO}`; const x0 = 120 + cx.measureText('"text": "').width;
    cx.font = `${mono}px ${MONO}`; const w = cx.measureText(typed).width;
    txt(cx, typed, x0, 692, mono, c[0], { font: MONO, align: 'left' });
    if (at < 0.45 || t % 0.5 < 0.25) { cx.fillStyle = c[0]; cx.fillRect(x0 + w + 3, 666, 5, 52); }
    txt(cx, '"', x0 + w + 10, 692, 46, look.dim, { font: MONO, align: 'left' });
    cx.restore();
    const k = pop(t - 0.35), hit = pop(at - 0.35, 2.6, 6);
    cx.save(); cx.translate(W / 2, cy); cx.scale(k, k);
    cx.save(); cx.shadowColor = look.shade; cx.shadowBlur = 60; cx.shadowOffsetY = 24; cx.fillStyle = c[0]; cx.beginPath(); cx.roundRect(-400, -half, 800, half * 2, 64); cx.fill(); cx.restore();
    cx.save(); cx.beginPath(); cx.roundRect(-400, -half, 800, half * 2, 64); cx.clip();
    for (let r = 0; r < 3; r++) { const q = seg(at, 0.3 + r * 0.1, 1.1 + r * 0.1); cx.globalAlpha = (1 - q) * 0.5; cx.strokeStyle = '#fff'; cx.lineWidth = 16; cx.beginPath(); cx.arc(0, 0, q * 560, 0, 7); if (q > 0) cx.stroke(); }
    cx.globalAlpha = 1;
    if (at > 0.35) { cx.scale(hit, hit); cx.rotate((1 - hit) * 0.12); lines(cx, fit(cx, word.toUpperCase(), 590, { px: 210, maxLines: 2 }), 0, 0, '#FFFFFF'); }
    cx.restore(); cx.restore();
  },
  title(cx, s, t, art) {
    const end = s.shatter ? seg(t, s.len - 0.7, s.len) : 0;
    const p = Math.min(seg(t, 0, 0.75), 1 - end);
    if (p >= 1) cx.drawImage(art.img, W / 2 - art.img.width / 2, 820 - art.img.height / 2);
    else swarm(cx, art.dots, W / 2, 820, p);
    if (s.sub) lines(cx, fit(cx, s.sub, 900, { px: 50, min: 30, maxLines: 2, font: MONO }), W / 2, 820 + art.img.height / 2 + 60, look.accent, { font: MONO, alpha: seg(t, 0.8, 1.1) * (1 - end) });
  },
  number(cx, s, t) {
    const [dx, dy] = shake(t, 0.95), text = typeof s.value === 'number' ? s.value.toLocaleString('en-US') : s.value;
    const { px } = fit(cx, text, 940, { px: text.length < 4 ? 520 : 320, min: 60, maxLines: 1 });
    cx.translate(dx, dy);
    if (s.kicker) txt(cx, s.kicker, W / 2, 480, 50, look.accent, { font: MONO, alpha: seg(t, 0.1, 0.4) });
    odometer(cx, text, W / 2, 800, px, look.ink, seg(t, 0.05, 1.05));
    const k = pop(t - 0.95);
    cx.save(); cx.translate(W / 2, 1100); cx.scale(k, k); lines(cx, fit(cx, s.label, 900, { px: 76, maxLines: 2 }), 0, 0, look.accent, { glow: 30 }); cx.restore();
  },
  card(cx, s, t, art) {
    const turn = lerp(-1.25, 0, eo(seg(t, 0, 0.8))) + Math.sin(t * 1.3) * 0.16;
    tilt(cx, art.img, W / 2, 860 + Math.sin(t * 1.7) * 14, { ry: turn, scale: lerp(0.7, 1, eo(seg(t, 0, 0.6))) });
  },
  bars(cx, s, t) {
    heading(cx, s.title, 420, t);
    const hi = Math.max(...s.items.map(i => i.value)) || 1, gap = Math.min(190, 800 / s.items.length);
    s.items.forEach((it, i) => {
      const p = eo(seg(t, 0.35 + i * 0.14, 1.25 + i * 0.14)), y = 640 + i * gap, best = it.value === hi;
      txt(cx, it.name, 80, y, 42, look.ink, { align: 'left', max: 620, alpha: seg(t, 0.25 + i * 0.14, 0.5 + i * 0.14) });
      txt(cx, `${Number((it.value * p).toFixed(Number.isInteger(it.value) ? 0 : 1)).toLocaleString('en-US')}${s.unit || ''}`, W - 80, y, 42, best ? look.accent : look.dim, { align: 'right', max: 280 });
      cx.fillStyle = look.track; cx.beginPath(); cx.roundRect(80, y + 38, W - 160, 46, 23); cx.fill();
      cx.save(); cx.fillStyle = look.colors ? hue(i + 5)[0] : best ? look.accent : look.dim;
      if (best && look.glow) { cx.shadowColor = look.accent; cx.shadowBlur = 36; }
      cx.beginPath(); cx.roundRect(80, y + 38, Math.max(46, (W - 160) * it.value / hi * p), 46, 23); cx.fill(); cx.restore();
    });
    if (s.source) txt(cx, s.source, W / 2, 1345, 28, look.dim, { font: MONO });
  },
  chart(cx, s, t) {
    const up = s.data.at(-1) >= s.data[0];
    chartCloseup(cx, s.data, eo(seg(t, 0.15, Math.min(1.7, s.len * 0.7))), { y: 640, h: 640, color: !up ? look.alarm : look.colors ? look.accent : look.good, label: s.label, source: s.source });
  },
  list(cx, s, t) {
    heading(cx, s.title, 430, t);
    const step = Math.min(0.55, (s.len - 1) / s.items.length);
    s.items.forEach((it, i) => {
      const at = 0.4 + i * step, k = eo(seg(t, at, at + 0.3)), y = 660 + i * 150;
      if (k <= 0) return;
      cx.save(); cx.globalAlpha = k; cx.translate((1 - k) * 220, 0);
      panel(cx, 70, y - 60, W - 140, 122, { r: 28, shadow: 30 });
      tick(cx, 145, y, 34, t - at - 0.1, look.accent);
      txt(cx, it, 215, y, 46, look.ink, { align: 'left', max: 760 });
      cx.restore();
    });
  },
  steps(cx, s, t) {
    const rows = s.rows.map(r => (typeof r === 'string' ? { label: r } : r));
    settings(cx, W / 2, 880, 920, s.title, rows, seg(t, 0.4, s.len - 0.3) * rows.length);
  },
  terminal(cx, s, t) {
    const K = codeKit(cx, 1, { accent: LOOKS.dark.accent }), shown = [];
    const typedLen = s.lines.filter(l => l.startsWith('$ ')).reduce((n, l) => n + l.length, 0), outs = s.lines.length;
    const px = clamp(Math.floor(880 / (0.602 * Math.max(...s.lines.map(l => l.length + 1)))), 22, 50);
    const cps = Math.max(24, typedLen / Math.max(0.5, s.len - 1 - outs * 0.16));
    let at = 0.3;
    for (const l of s.lines) {
      if (t < at) break;
      if (l.startsWith('$ ')) { const part = K.typed(l, t, at, cps); shown.push({ s: part + (part.length < l.length && t % 0.5 < 0.3 ? '▌' : ''), color: '#fff', px }); at += l.length / cps + 0.12; }
      else { shown.push({ s: l, color: /^(✓|✔|ok|done)/i.test(l) ? K.colors.add : '#9aa4b5', px }); at += 0.16; }
    }
    const h = 130 + s.lines.length * px * 1.55;
    K.terminal({ x: 60, y: 880 - h / 2, w: 960, h, title: s.title || 'zsh', lines: shown, k: seg(t, 0, 0.3) });
  },
  code(cx, s, t) {
    const K = codeKit(cx, 1, { accent: LOOKS.dark.accent }), code = Array.isArray(s.code) ? s.code : s.code.split('\n');
    const px = clamp(Math.floor(850 / (0.602 * Math.max(...code.map(l => l.length)))), 20, 37);
    const h = clamp(110 + code.length * px * 1.64, 300, 940), from = clamp(s.from ?? 1, 1, code.length), to = clamp(s.to ?? code.length, from, code.length);
    K.codeView({ file: s.file, code, x: 50, y: 880 - h / 2, w: 980, h, from, to, added: s.added || [], t, t0: 0.2, k: seg(t, 0, 0.3), px });
  },
  end(cx, s, t) {
    const [dx, dy] = shake(t, 0.2, 16);
    cx.translate(dx, dy);
    tick(cx, W / 2, 590, 110, t - 0.05, look.accent);
    const k = pop(t - 0.25);
    cx.save(); cx.translate(W / 2, 870); cx.scale(k, k); lines(cx, fit(cx, s.text, 920, { px: 124, maxLines: 3 }), 0, 0, look.ink); cx.restore();
    if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 46, min: 26, maxLines: 2, font: MONO }), W / 2, 1140, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9) });
  },
};

/** Sprites are painted once, before the first frame. */
const PREPARE = {
  chat(s) {
    const probe = document.createElement('canvas').getContext('2d');
    let y = 0;
    const bubbles = s.messages.map(m => {
      const block = fit(probe, m.text, 640, { px: 48, min: 30, maxLines: 4 });
      probe.font = `${block.px}px ${FONT}`;
      const b = { block, y, w: Math.max(...block.lines.map(l => probe.measureText(l).width)) + 84, h: block.lines.length * block.px * 1.14 + 52 };
      y += b.h + 28;
      return b;
    });
    return { bubbles, height: y };
  },
  photo(s, photos) {
    const photo = photos.get(s.src), iw = photo?.naturalWidth || 4, ih = photo?.naturalHeight || 5, { maxH } = photoBox(s);
    const paint = (c, x, y, w, h, r) => {
      c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
      const k = Math.max(w / iw, h / ih);
      if (photo) c.drawImage(photo, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k);
      else {
        c.fillStyle = look.card; c.fillRect(x, y, w, h); c.fillStyle = look.accent + '33'; c.fillRect(x, y, w, h);
        txt(c, 'Add a photo', x + w / 2, y + h / 2 - 30, 60, look.ink, { max: w - 60 }); txt(c, s.src.slice(0, 40), x + w / 2, y + h / 2 + 40, 30, look.dim, { font: MONO, max: w - 60 });
      }
      c.restore();
    };
    if (s.frame === 'full') return { img: sprite(1215, 2160, (c, w, h) => paint(c, 0, 0, w, h, 0)) };
    if (s.frame === 'phone') {
      const h = maxH, w = Math.round(h * 0.49);
      return { img: sprite(w + 80, h + 80, c => {
        panel(c, 40, 40, w, h, { fill: '#14141C', stroke: 'rgba(255,255,255,.25)', r: 64, shadow: 36 });
        paint(c, 54, 54, w - 28, h - 28, 52);
        c.fillStyle = '#14141C'; c.beginPath(); c.roundRect(w / 2 + 40 - 55, 70, 110, 28, 14); c.fill();
      }) };
    }
    const k = Math.min(860 / iw, (maxH - 28) / ih), w = Math.round(iw * k), h = Math.round(ih * k);
    return { img: sprite(w + 108, h + 108, c => { panel(c, 40, 40, w + 28, h + 28, { r: 44, shadow: 36 }); paint(c, 54, 54, w, h, 32); }) };
  },
  title(s) {
    const probe = document.createElement('canvas').getContext('2d'), block = fit(probe, s.text.toUpperCase(), 940, { px: 190, maxLines: 4 });
    const img = sprite(1000, Math.ceil(block.lines.length * block.px * 1.14 + 40), (c, w, h) => lines(c, block, w / 2, h / 2, l => (look.colors && l % 2 ? hue(l >> 1)[0] : look.ink)));
    return { img, dots: particles(img, 10) };
  },
  card(s) {
    const img = sprite(900, 720, (c, w, h) => {
      panel(c, 30, 30, w - 60, h - 60, { r: 48, shadow: 30, stroke: look.accent });
      c.fillStyle = look.accent; c.beginPath(); c.roundRect(90, 100, 110, 14, 7); c.fill();
      const next = lines(c, fit(c, s.title, 700, { px: 104, maxLines: 2 }), 90, 250, look.ink, { align: 'left' });
      if (s.sub) lines(c, fit(c, s.sub, 710, { px: 44, min: 28, maxLines: 3, font: MONO }), 90, Math.max(420, next + 40), look.dim, { align: 'left', font: MONO });
      let x = 90;
      for (const tag of s.tags || []) {
        c.font = `30px ${MONO}`;
        const tw = c.measureText(tag).width + 44;
        if (x + tw > w - 80) break;
        c.fillStyle = look.accent + '33'; c.beginPath(); c.roundRect(x, h - 150, tw, 60, 30); c.fill();
        txt(c, tag, x + tw / 2, h - 119, 30, look.accent, { font: MONO });
        x += tw + 16;
      }
    });
    return { img };
  },
};

const loading = new Map();
/** Load every photo in a script: Map of src → image. `resolve` turns a src into a URL. Photos that fail are left out. */
export async function loadPhotos(doc, resolve = src => src) {
  const found = new Map();
  if (problems(doc).length) return found;
  await Promise.all(doc.scenes.filter(s => s.type === 'photo').map(async ({ src }) => {
    const url = resolve(src);
    if (!loading.has(url)) {
      const img = new Image();
      img.crossOrigin = 'anonymous';                       // without it the canvas could not be recorded
      img.src = url;
      loading.set(url, img.decode().then(() => img));
    }
    try { found.set(src, await loading.get(url)); } catch { loading.delete(url); }
  }));
  return found;
}

/** `photos` comes from loadPhotos(). `missing` lists the ones a script names but that did not load. */
export function createPlayer(canvas, doc, { photos = new Map() } = {}) {
  const wrong = problems(doc);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const { scenes, dur } = timeline(doc), cx = canvas.getContext('2d');
  const { colors } = LOOKS[doc.look || 'dark'];
  const setLook = i => useLook(doc.look || 'dark', {
    ...(colors && { accent: colors[i % colors.length][0] }),
    ...(doc.accent && { accent: doc.accent, colors: colors?.map(c => [doc.accent, ...c.slice(1)]) }),
  });
  const art = scenes.map((s, i) => { setLook(i); return PREPARE[s.type]?.(s, photos); });
  const missing = [...new Set(scenes.filter(s => s.type === 'photo' && !photos.has(s.src)).map(s => s.src))];

  function draw(time) {
    const t = clamp(time, 0, dur - 1e-6), i = Math.max(0, scenes.findLastIndex(s => s.t0 <= t)), s = scenes[i], local = t - s.t0;
    setLook(i);
    cx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const full = s.type === 'photo' && s.frame === 'full', scene = () => DRAW[s.type](cx, s, local, art[i]);
    if (colors) {
      pastel(cx, t, hue(i));
      cx.save();
      if (!s.words.length && !full) { cx.translate(W / 2, 960); cx.scale(1.04, 1.04); cx.translate(-W / 2, s.type === 'swap' ? -850 : -870); }   // no captions: use the room below
      shot(cx, local, s.len, scene, { push: 0.03 });
      cx.restore();
      const left = s.len - local;
      if (i < scenes.length - 1 && left < 0.2) sweep(cx, 1 - left / 0.2, [hue(i + 1)[1], hue(i + 1)[0]]);
      else if (i && local < 0.3) sweep(cx, 1 + local / 0.3, [hue(i)[1], hue(i)[0]]);
    } else {
      stage(cx, t);
      shot(cx, local, s.len, scene);
    }
    if (s.words.length) captions(cx, s.words, local, { y: 1500 });
    if (doc.handle) txt(cx, doc.handle, W / 2, 150, 34, full ? '#FFFFFF' : look.dim, { font: MONO });
    cx.fillStyle = look.track; cx.fillRect(0, H - 12, W, 12);
    cx.fillStyle = look.accent; cx.fillRect(0, H - 12, W * t / dur, 12);
  }
  return { dur, scenes, draw, missing };
}
