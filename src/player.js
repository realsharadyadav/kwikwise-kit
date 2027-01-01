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

const DRAW = {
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

export function createPlayer(canvas, doc) {
  const wrong = problems(doc);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const { scenes, dur } = timeline(doc), cx = canvas.getContext('2d');
  const { colors } = LOOKS[doc.look || 'dark'];
  const setLook = i => useLook(doc.look || 'dark', {
    ...(colors && { accent: colors[i % colors.length][0] }),
    ...(doc.accent && { accent: doc.accent, colors: colors?.map(c => [doc.accent, ...c.slice(1)]) }),
  });
  const art = scenes.map((s, i) => { setLook(i); return PREPARE[s.type]?.(s); });

  function draw(time) {
    const t = clamp(time, 0, dur - 1e-6), i = Math.max(0, scenes.findLastIndex(s => s.t0 <= t)), s = scenes[i], local = t - s.t0;
    setLook(i);
    cx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const scene = () => DRAW[s.type](cx, s, local, art[i]);
    if (colors) {
      pastel(cx, t, hue(i));
      cx.save();
      if (!s.words.length) { cx.translate(W / 2, 960); cx.scale(1.04, 1.04); cx.translate(-W / 2, s.type === 'swap' ? -850 : -870); }   // no captions: use the room below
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
    if (doc.handle) txt(cx, doc.handle, W / 2, 150, 34, look.dim, { font: MONO });
    cx.fillStyle = look.track; cx.fillRect(0, H - 12, W, 12);
    cx.fillStyle = look.accent; cx.fillRect(0, H - 12, W * t / dur, 12);
  }
  return { dur, scenes, draw };
}
