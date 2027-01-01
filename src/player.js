// Turns a script into frames: draw(t) paints the picture at second t. Same script, same t, same pixels.
import { LOOKS, look, useLook, stage, shot, captions, pop, shake, txt, panel, sprite, tilt, particles, swarm, odometer, tick, FONT, MONO,
  clamp, lerp, seg, eo } from './motion.js';
import { settings, chartCloseup } from './scenekit.js';
import { codeKit } from './codekit.js';
import { problems, showsPhoto, sizeOf, timeline } from './script.js';

// The shape being drawn. Tall is the original layout; square and wide are `flat` and get a layout of their own.
let W = 1080, H = 1920, flat = false, wide = false, named = false;
function useShape(doc) { [W, H] = sizeOf(doc); flat = H <= W; wide = W > H; named = Boolean(doc.handle); }

/** Flat shapes: the room between the name on top and the captions. */
function area(s) {
  const x = wide ? 120 : 60, y = named ? 105 : 60, bottom = H - (s.words.length ? 190 : 65);
  return { x, y, w: W - x * 2, h: bottom - y, mid: W / 2, cy: (y + bottom) / 2 };
}
/** Flat shapes: a place for the heading and one for the rest. Side by side when wide, one above the other when square. */
function split(s, head = true, strip = 130) {
  const a = area(s);
  if (!head) return { head: null, body: a };
  if (!wide) return { head: { ...a, h: strip, cy: a.y + strip / 2 }, body: { ...a, y: a.y + strip + 25, h: a.h - strip - 25, cy: a.y + (a.h + strip + 25) / 2 } };
  const w = Math.round(a.w * 0.34), x = a.x + w + 80, rest = a.w - w - 80;
  return { head: { ...a, w, mid: a.x + w / 2 }, body: { ...a, x, w: rest, mid: x + rest / 2 } };
}
/** The same room in units z times as large, so small window text grows. */
const zoomed = (a, z) => ({ w: a.w / z, h: a.h / z, cy: a.cy / z });
/** Draw something h high in the middle of a box, as large as fits. fn gets the width it can use. */
function inBox(cx, box, h, fn, { most = 1.15, maxW = 1200 } = {}) {
  const k = Math.min(most, box.h / h), w = Math.min(maxW, box.w / k);
  cx.save(); cx.translate(box.mid - w * k / 2, box.cy - h * k / 2); cx.scale(k, k); fn(w); cx.restore();
}

/** Break text into lines that fit, at the largest size that keeps it within maxLines. */
function fit(cx, text, maxW, { px = 150, min = 48, maxLines = 4, maxH = Infinity, font = FONT } = {}) {
  const words = String(text).split(/\s+/);
  for (; ; px -= 6) {
    cx.font = `${px}px ${font}`;
    const lines = [];
    for (const w of words) {
      const joined = lines.length ? `${lines.at(-1)} ${w}` : w;
      if (lines.length && cx.measureText(joined).width <= maxW) lines[lines.length - 1] = joined; else lines.push(w);
    }
    if (px <= min || (lines.length <= maxLines && lines.length * px * 1.14 <= maxH && lines.every(l => cx.measureText(l).width <= maxW))) return { lines, px };
  }
}

/** Fit several texts at one size. Only a text that is much too long for it gets smaller than the rest. */
function fitAll(cx, texts, maxW, opts) { const all = texts.map(t => fit(cx, t, maxW, opts).px), px = Math.max(Math.min(...all), Math.round(Math.max(...all) * 0.65)); return texts.map(t => fit(cx, t, maxW, { ...opts, px })); }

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

/** A heading in its box, for the flat shapes. */
function headline(cx, text, box, t, opts = {}) {
  const k = pop(t), block = fit(cx, text, box.w, { px: wide ? 96 : 76, min: 30, maxLines: wide ? 5 : 2, maxH: box.h, ...opts });
  cx.save(); cx.translate(box.mid, box.cy); cx.scale(k, k); lines(cx, block, 0, 0, look.ink, { max: box.w }); cx.restore();
}

/** The colours of scene i. Looks without `colors` use their accent everywhere. */
const hue = i => (look.colors ? look.colors[i % look.colors.length] : [look.accent, look.accent + '33', look.accent + '33']);

/** The light look's background: drifting pastels and a few floating shapes. */
function pastel(cx, t, [main, a, b]) {
  const fx = W / 1080, fy = H / 1920;
  cx.fillStyle = look.ground; cx.fillRect(0, 0, W, H);
  const blob = (x, y, r, c) => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(0.45, c + 'B0'); g.addColorStop(1, c + '00'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); };
  blob((120 + Math.sin(t * 0.7) * 130) * fx, (260 + Math.cos(t * 0.6) * 110) * fy, 1000, a);
  blob((1000 + Math.cos(t * 0.5) * 130) * fx, (1640 + Math.sin(t * 0.8) * 120) * fy, 1050, b);
  blob((1040 + Math.sin(t * 0.4) * 90) * fx, 520 * fy, 560, '#E4F6FF');
  const shapes = [[120, 190, 42, 0], [960, 180, 32, 1], [90, 1560, 40, 1], [960, 1500, 60, 0], [820, 1720, 26, 2], [250, 1740, 30, 2], [1000, 960, 22, 2], [60, 960, 24, 2]];
  shapes.forEach(([x, y, s, kind], i) => {
    cx.save(); cx.translate(x * fx + Math.sin(t * 0.9 + i * 2) * 22, y * fy + Math.cos(t * 1.1 + i) * 30); cx.rotate(t * 0.5 + i); cx.globalAlpha = 0.5;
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

/** Where a framed photo sits; captions start near y 1450. Flat shapes also say where its words go. */
function photoBox(s) {
  if (!flat) return { cx: W / 2, maxW: 860, ...tallPhotoBox(s) };
  const { head, body } = split(s, wide ? Boolean(s.title || s.sub) : Boolean(s.title), 110), under = s.sub && !wide ? 75 : 0;
  return { cx: body.mid, cy: body.cy - under / 2, maxW: body.w - 20, maxH: body.h - under, head, subAt: wide ? null : [W / 2, body.y + body.h - 22] };
}
const tallPhotoBox = s => (s.sub && s.words.length ? { cy: s.title ? 850 : 790, maxH: 740 } : { cy: 920 - (s.sub ? 40 : 0) - (s.title ? 0 : 60), maxH: s.sub ? 820 : 920 });
/** The room for a post card. */
const postBox = s => (flat ? area(s) : { w: 940, h: s.words.length ? 1080 : 1180, mid: W / 2, cy: s.words.length ? 840 : 880 });

const DRAW = {
  chat(cx, s, t, art) {
    const inn = eo(seg(t, 0, 0.35)), k = flat ? art.k : Math.min(1, 1000 / art.height), [L, R] = flat ? [0, art.w] : [60, 1020], each = Math.min(1.1, (s.len - 1) / s.messages.length);
    cx.save(); cx.globalAlpha *= inn;
    if (wide) {
      const { head } = split(s);
      cx.fillStyle = look.accent; cx.beginPath(); cx.arc(head.mid, head.cy - 80, 110, 0, 7); cx.fill();
      txt(cx, [...s.name][0].toUpperCase(), head.mid, head.cy - 76, 110, '#FFFFFF');
      const block = fit(cx, s.name, head.w, { px: 72, min: 30, maxLines: 2 });
      lines(cx, block, head.mid, head.cy + 55 + block.lines.length * block.px * 0.57, look.ink, { max: head.w });
    } else {
    if (flat) cx.translate(0, area(s).y - 270 + (110 - 150) / 2);
    panel(cx, 60, flat ? 290 : 270, 960, flat ? 110 : 150, { r: 44, shadow: 30 });
    cx.fillStyle = look.accent; cx.beginPath(); cx.arc(150, 345, 46, 0, 7); cx.fill();
    txt(cx, [...s.name][0].toUpperCase(), 150, 347, 46, '#FFFFFF');
    txt(cx, s.name, 225, 345, 50, look.ink, { align: 'left', max: 740 });
    }
    cx.restore();
    cx.save();
    if (flat) { const { body } = split(s, true, 110); cx.translate(body.x, wide ? body.cy - art.height * k / 2 : body.y); cx.scale(k, k); }
    else { cx.translate(W / 2, 460); cx.scale(k, k); cx.translate(-W / 2, 0); }
    art.bubbles.forEach((b, i) => {
      const at = 0.35 + i * each, mine = s.messages[i].from === 'me', x = mine ? R - b.w : L, wait = mine ? 0 : Math.min(0.5, each * 0.5);
      if (t < at) return;
      if (t < at + wait) {                                             // "typing…" before their reply
        panel(cx, L, b.y, 170, 92, { r: 40, shadow: 20 });
        for (let d = 0; d < 3; d++) { cx.fillStyle = look.dim; cx.beginPath(); cx.arc(L + 48 + d * 37, b.y + 46 - Math.max(0, Math.sin(t * 9 - d)) * 12, 10, 0, 7); cx.fill(); }
        return;
      }
      const p = pop(t - at - wait, 2.4, 9);
      cx.save(); cx.translate(mine ? R : L, b.y + b.h); cx.scale(p, p); cx.translate(mine ? -R : -L, -b.y - b.h);
      panel(cx, x, b.y, b.w, b.h, { r: 40, shadow: 20, ...(mine && { fill: look.accent, stroke: 'transparent' }) });
      lines(cx, b.block, x + 42, b.y + b.h / 2, mine ? '#FFFFFF' : look.ink, { align: 'left' });
      cx.restore();
    });
    cx.restore();
  },
  quiz(cx, s, t) {
    const reveal = s.len * 0.66, left = clamp(1 - (t - 0.4) / (reveal - 0.4)), shown = t >= reveal;
    const option = (o, i, mid, y, half) => {
      const k = eo(seg(t, 0.25 + i * 0.1, 0.6 + i * 0.1)), right = i + 1 === s.answer, hit = shown && right ? 1 + 0.05 * Math.max(0, 1 - (t - reveal) * 4) : 1;
      cx.save(); cx.globalAlpha *= k * (shown && !right ? 0.35 : 1); cx.translate(mid + (1 - k) * 220, y); cx.scale(hit, hit);
      panel(cx, -half, -62, half * 2, 124, { r: 34, shadow: 26, ...(shown && right && { fill: look.good, stroke: 'transparent' }) });
      const ink = shown && right ? (look === LOOKS.dark || look.glow ? '#0c1a10' : '#FFFFFF') : look.ink;
      txt(cx, 'ABCD'[i], 65 - half, 0, 50, shown && right ? ink : look.accent); txt(cx, o, 130 - half, 0, 48, ink, { align: 'left', max: half * 2 - 180 });
      cx.restore();
    };
    let mid = W / 2, y;
    if (flat) {
      const { head, body } = split(s, true, 170), ask = wide ? { ...head, h: head.h - 190, cy: head.cy - 95 } : { ...head, w: head.w - 170, mid: head.mid - 85 }, block = fit(cx, s.question, ask.w, { px: 84, min: 30, maxLines: wide ? 5 : 3, maxH: ask.h });
      lines(cx, block, ask.mid, ask.cy, look.ink, { alpha: seg(t, 0, 0.3), max: ask.w });
      inBox(cx, body, s.options.length * 145 - 21, w => s.options.forEach((o, i) => option(o, i, w / 2, 62 + i * 145, w / 2)));
      [mid, y] = wide ? [head.mid, ask.cy + block.lines.length * block.px * 0.57 + 115] : [head.x + head.w - 70, head.cy];
    } else {
      lines(cx, fit(cx, s.question, 940, { px: 88, min: 44, maxLines: 3 }), W / 2, 400, look.ink, { alpha: seg(t, 0, 0.3) });
      const gap = Math.min(165, 660 / s.options.length);
      s.options.forEach((o, i) => option(o, i, W / 2, 660 + i * gap, 470));
      y = 660 + (s.options.length - 1) * gap + 165;
    }
    if (shown) return;
    cx.save(); cx.globalAlpha *= seg(t, 0.3, 0.6); cx.lineWidth = 14; cx.lineCap = 'round';
    cx.strokeStyle = look.track; cx.beginPath(); cx.arc(mid, y, 58, 0, Math.PI * 2); cx.stroke();
    cx.strokeStyle = look.accent; cx.beginPath(); cx.arc(mid, y, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); cx.stroke();
    txt(cx, String(Math.max(1, Math.ceil(left * Math.min(3, Math.ceil(reveal))))), mid, y + 2, 54, look.ink);
    cx.restore();
  },
  versus(cx, s, t) {
    const won = s.winner ? eo(seg(t, s.len * 0.62, s.len * 0.62 + 0.35)) : 0, rows = Math.max(s.left.points?.length || 0, s.right.points?.length || 0);
    let h = 250 + rows * 130, top = 900 - h / 2, pw = 470, xs = [52, 558], nameY = 120, firstY = 275, pitch = 130, size = 40, many = 2, badge = [W / 2, top + 20, 1];
    if (flat) {
      const box = area(s), strip = s.title ? 115 : 0, gap = wide ? 130 : 84, room = box.h - strip;
      if (s.title) headline(cx, s.title, { ...box, h: 95, cy: box.y + 47 }, t, { maxLines: wide ? 1 : 2 });
      pitch = Math.min(112, (room - 185) / Math.max(1, rows)); h = 175 + rows * pitch; top = box.y + strip + (room - h) / 2;
      pw = (Math.min(box.w, 1500) - gap) / 2; xs = [W / 2 - gap / 2 - pw, W / 2 + gap / 2]; nameY = 90; firstY = 165 + pitch / 2; size = 44; many = wide ? 1 : 2; badge = [W / 2, top + h / 2, 0.7];
    } else if (s.title) heading(cx, s.title, 350, t);
    ['left', 'right'].forEach((name, i) => {
      const o = s[name], k = eo(seg(t, 0.1, 0.55)), best = s.winner === name, x = xs[i];
      cx.save(); cx.translate((i ? 1 : -1) * (1 - k) * 560, 0); cx.globalAlpha *= s.winner && !best ? 1 - won * 0.55 : 1;
      const z = best ? 1 + won * 0.04 : 1; cx.translate(x + pw / 2, top + h / 2); cx.scale(z, z); cx.translate(-pw / 2, -h / 2);
      panel(cx, 0, 0, pw, h, { r: 44, shadow: 40 });
      if (best && won) { cx.save(); cx.globalAlpha *= won; cx.strokeStyle = look.good; cx.lineWidth = 10; cx.beginPath(); cx.roundRect(0, 0, pw, h, 44); cx.stroke(); cx.restore(); }
      lines(cx, fit(cx, o.name, pw - 70, { px: 72, min: 34, maxLines: 2, ...(flat && { maxH: 130 }) }), pw / 2, nameY, i ? (look.hot === look.accent ? look.good : look.hot) : look.accent);
      (o.points || []).forEach((p, j) => lines(cx, fit(cx, p, pw - 60, { px: size, min: 24, maxLines: many, ...(flat && { maxH: pitch }) }), pw / 2, firstY + j * pitch, look.ink, { alpha: seg(t, 0.6 + j * 0.25, 0.85 + j * 0.25) }));
      cx.restore();
    });
    const k = pop(t - 0.45) * (1 - won);
    if (k > 0) { cx.save(); cx.translate(badge[0], badge[1]); cx.scale(k * badge[2], k * badge[2]); cx.fillStyle = look.ink; cx.beginPath(); cx.arc(0, 0, 74, 0, 7); cx.fill(); txt(cx, 'VS', 0, 2, 54, look.ground); cx.restore(); }
  },
  quote(cx, s, t) {
    const box = flat && area(s), block = flat ? fit(cx, s.text, Math.min(box.w, 1400), { px: 104, min: 30, maxLines: 6, maxH: box.h - (s.by ? 230 : 140) }) : fit(cx, s.text, 900, { px: 112, min: 50, maxLines: 6 }), total = block.lines.reduce((n, l) => n + l.split(' ').length, 0), pace = Math.min(0.28, (s.len - 1.2) / total), lh = block.px * 1.18, top = (flat ? box.cy + (s.by ? 25 : 65) : 860) - (block.lines.length - 1) * lh / 2;
    const k = pop(t) * (flat ? 0.75 : 1);
    cx.save(); cx.translate(W / 2, top - block.px / 2 - (flat ? 55 : 90)); cx.scale(k, k); txt(cx, '\u201C', 0, 70, 280, look.accent); cx.restore();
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
    if (s.by) txt(cx, `\u2014 ${s.by}`, W / 2, top + (block.lines.length - 1) * lh + block.px / 2 + (flat ? 60 : 90), 48, look.accent, { font: MONO, alpha: seg(t, 0.4 + total * pace, 0.7 + total * pace), max: 900 });
  },
  photo(cx, s, t, art) {
    if (s.frame === 'full') {
      const k = 1 + 0.12 * clamp(t / s.len), w = W * k, h = H * k;
      if (art.live) art.cover(cx, (W - w) / 2, (H - h) / 2, w, h); else cx.drawImage(art.img, (W - w) / 2, (H - h) / 2, w, h);
      for (const [y0, y1, a] of flat ? [[0, 200, 0.5], [H, H - 620, 0.85]] : [[0, 360, 0.5], [H, 700, 0.85]]) {
        const g = cx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, `rgba(8,8,16,${a})`); g.addColorStop(1, 'rgba(8,8,16,0)');
        cx.fillStyle = g; cx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
      }
      const up = eo(seg(t, 0.15, 0.6)), lift = s.words.length ? 90 : 0;       // captions go below
      if (flat) {
        const box = area(s), low = box.y + box.h;
        const block = s.title && fit(cx, s.title, box.w, { px: wide ? 110 : 92, maxLines: 2 });
        if (block) lines(cx, block, W / 2, low - (s.sub ? 75 : 0) - block.lines.length * block.px * 0.57 + (1 - up) * 80, '#FFFFFF', { alpha: up, max: box.w });
        if (s.sub) lines(cx, fit(cx, s.sub, box.w, { px: 42, min: 26, maxLines: 1, font: MONO }), W / 2, low - 30, '#FFFFFF', { font: MONO, alpha: seg(t, 0.5, 0.8), max: box.w });
        return;
      }
      if (s.title) lines(cx, fit(cx, s.title, 920, { px: 124, maxLines: 2 }), W / 2, 1210 - lift + (1 - up) * 80, '#FFFFFF', { alpha: up });
      if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 46, min: 28, maxLines: 1, font: MONO }), W / 2, 1395 - lift, '#FFFFFF', { font: MONO, alpha: seg(t, 0.5, 0.8) });
      return;
    }
    art.paint?.();
    const { cx: mid, cy, head, subAt } = photoBox(s), turn = lerp(s.frame === 'phone' ? 1.2 : -1.2, 0, eo(seg(t, 0, 0.8))) + Math.sin(t * 1.3) * 0.1;
    tilt(cx, art.img, mid, cy + Math.sin(t * 1.7) * 10, { ry: turn, scale: lerp(0.7, 1, eo(seg(t, 0, 0.6))) });
    if (flat) {
      const sub = (w, x, y, maxLines) => lines(cx, fit(cx, s.sub, w, { px: 40, min: 26, maxLines, font: MONO }), x, y, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9), max: w });
      if (s.title) headline(cx, s.title, wide && s.sub ? { ...head, h: head.h - 200, cy: head.cy - 60 } : head, t - 0.15);
      if (s.sub && subAt) sub(W - 120, ...subAt, 1);
      else if (s.sub) { const block = s.title ? fit(cx, s.title, head.w, { px: 96, min: 30, maxLines: 5, maxH: head.h - 200 }) : null; sub(head.w, head.mid, block ? head.cy - 60 + block.lines.length * block.px * 0.57 + 75 : head.cy, 3); }
      return;
    }
    if (s.title) heading(cx, s.title, 330, t - 0.15);
    if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 44, min: 26, maxLines: 1, font: MONO }), W / 2, cy + art.img.height / 2 + 25, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9) });
  },
  clip(cx, s, t, art) { DRAW.photo(cx, s, t, art); },
  swap(cx, s, t) {
    const each = (s.len - 0.5) / s.swaps.length, i = clamp(Math.floor((t - 0.3) / each), 0, s.swaps.length - 1), at = t - 0.3 - i * each, word = s.swaps[i], c = hue(i + 1);
    const mono = Math.min(46, 940 / word.length);
    let [cy, half] = s.words.length ? [1150, 240] : [1210, 310], mid = W / 2, side = 400, px = 70, py = 450, pw = 940, ph = 330, row = 150;   // leaves room for captions
    if (flat) {
      const box = area(s), y = box.y + 125, h = box.h - 125;
      headline(cx, s.title, { ...box, h: 105, cy: box.y + 52 }, t, { maxLines: wide ? 1 : 2 });
      if (wide) { pw = 820; px = W / 2 - 20 - pw; ph = Math.min(h, 480); py = y + (h - ph) / 2; row = 190; mid = W / 2 + 20 + pw / 2; side = pw / 2; cy = y + h / 2; half = ph / 2; }
      else { ph = 210; py = y; row = 0; side = 470; half = (h - ph - 25) / 2; cy = y + ph + 25 + half; }
    } else heading(cx, s.title, 330, t);
    const line = py + (row ? row + 92 : 145);
    const inn = eo(seg(t, 0.1, 0.5)), typed = word.slice(0, Math.ceil(word.length * seg(at, 0, 0.35)));
    cx.save(); cx.globalAlpha = inn; cx.translate(0, (1 - inn) * 120);
    panel(cx, px, py, pw, ph, { r: 40, shadow: 40 });
    ['#FF8FA9', '#8FC4FF', '#7FE0CC'].forEach((d, n) => { cx.fillStyle = d; cx.beginPath(); cx.arc(px + 55 + n * 44, py + 55, 13, 0, 7); cx.fill(); });
    txt(cx, 'video.json', px + pw - 60, py + 55, 30, look.dim, { font: MONO, align: 'right' });
    if (row) txt(cx, '"type": "title",', px + 50, py + row, 46, look.dim, { font: MONO, align: 'left' });
    cx.fillStyle = c[1]; cx.beginPath(); cx.roundRect(px + 26, line - 44, pw - 52, 88, 22); cx.fill();
    txt(cx, '"text": "', px + 50, line, 46, look.dim, { font: MONO, align: 'left' });
    cx.font = `46px ${MONO}`; const x0 = px + 50 + cx.measureText('"text": "').width;
    cx.font = `${mono}px ${MONO}`; const w = cx.measureText(typed).width;
    txt(cx, typed, x0, line, mono, c[0], { font: MONO, align: 'left' });
    if (at < 0.45 || t % 0.5 < 0.25) { cx.fillStyle = c[0]; cx.fillRect(x0 + w + 3, line - 26, 5, 52); }
    txt(cx, '"', x0 + w + 10, line, 46, look.dim, { font: MONO, align: 'left' });
    cx.restore();
    const k = pop(t - 0.35), hit = pop(at - 0.35, 2.6, 6);
    cx.save(); cx.translate(mid, cy); cx.scale(k, k);
    cx.save(); cx.shadowColor = look.shade; cx.shadowBlur = 60; cx.shadowOffsetY = 24; cx.fillStyle = c[0]; cx.beginPath(); cx.roundRect(-side, -half, side * 2, half * 2, 64); cx.fill(); cx.restore();
    cx.save(); cx.beginPath(); cx.roundRect(-side, -half, side * 2, half * 2, 64); cx.clip();
    for (let r = 0; r < 3; r++) { const q = seg(at, 0.3 + r * 0.1, 1.1 + r * 0.1); cx.globalAlpha = (1 - q) * 0.5; cx.strokeStyle = '#fff'; cx.lineWidth = 16; cx.beginPath(); cx.arc(0, 0, q * 560, 0, 7); if (q > 0) cx.stroke(); }
    cx.globalAlpha = 1;
    if (at > 0.35) { cx.scale(hit, hit); cx.rotate((1 - hit) * 0.12); lines(cx, fit(cx, word.toUpperCase(), side * 2 - 210, { px: 210, maxLines: 2, ...(flat && { maxH: half * 1.7 }) }), 0, 0, '#FFFFFF'); }
    cx.restore(); cx.restore();
  },
  title(cx, s, t, art) {
    const end = s.shatter ? seg(t, s.len - 0.7, s.len) : 0;
    const p = Math.min(seg(t, 0, 0.75), 1 - end), cy = flat ? area(s).cy - (s.sub ? 55 : 0) : 820;
    if (p >= 1) cx.drawImage(art.img, W / 2 - art.img.width / 2, cy - art.img.height / 2);
    else swarm(cx, art.dots, W / 2, cy, p);
    if (s.sub && flat) lines(cx, fit(cx, s.sub, area(s).w, { px: 46, min: 28, maxLines: wide ? 1 : 2, font: MONO }), W / 2, cy + art.img.height / 2 + 45, look.accent, { font: MONO, alpha: seg(t, 0.8, 1.1) * (1 - end), max: area(s).w });
    else if (s.sub) lines(cx, fit(cx, s.sub, 900, { px: 50, min: 30, maxLines: 2, font: MONO }), W / 2, 820 + art.img.height / 2 + 60, look.accent, { font: MONO, alpha: seg(t, 0.8, 1.1) * (1 - end) });
  },
  number(cx, s, t) {
    const [dx, dy] = shake(t, 0.95), text = typeof s.value === 'number' ? s.value.toLocaleString('en-US') : s.value;
    if (flat) {
      const box = area(s), { px } = fit(cx, text, box.w, { px: text.length < 4 ? 400 : 300, min: 60, maxLines: 1, maxH: box.h * 0.62 }), label = fit(cx, s.label, box.w, { px: 72, min: 34, maxLines: wide ? 1 : 2 });
      const high = label.lines.length * label.px * 1.14, over = s.kicker ? 70 : 0, top = box.cy - (over + px * 1.05 + 20 + high) / 2;
      cx.translate(dx, dy);
      if (s.kicker) txt(cx, s.kicker, W / 2, top + 25, 46, look.accent, { font: MONO, alpha: seg(t, 0.1, 0.4), max: box.w });
      odometer(cx, text, W / 2, top + over + px * 0.525, px, look.ink, seg(t, 0.05, 1.05));
      const k = pop(t - 0.95);
      cx.save(); cx.translate(W / 2, top + over + px * 1.05 + 20 + high / 2); cx.scale(k, k); lines(cx, label, 0, 0, look.accent, { glow: 30, max: box.w }); cx.restore();
      return;
    }
    const { px } = fit(cx, text, 940, { px: text.length < 4 ? 520 : 320, min: 60, maxLines: 1 });
    cx.translate(dx, dy);
    if (s.kicker) txt(cx, s.kicker, W / 2, 480, 50, look.accent, { font: MONO, alpha: seg(t, 0.1, 0.4) });
    odometer(cx, text, W / 2, 800, px, look.ink, seg(t, 0.05, 1.05));
    const k = pop(t - 0.95);
    cx.save(); cx.translate(W / 2, 1100); cx.scale(k, k); lines(cx, fit(cx, s.label, 900, { px: 76, maxLines: 2 }), 0, 0, look.accent, { glow: 30 }); cx.restore();
  },
  card(cx, s, t, art) {
    const turn = lerp(-1.25, 0, eo(seg(t, 0, 0.8))) + Math.sin(t * 1.3) * 0.16;
    tilt(cx, art.img, W / 2, (flat ? area(s).cy : 860) + Math.sin(t * 1.7) * (flat ? 8 : 14), { ry: turn, scale: lerp(0.7, 1, eo(seg(t, 0, 0.6))) });
  },
  bars(cx, s, t) {
    const hi = Math.max(...s.items.map(i => i.value)) || 1, gap = Math.min(190, 800 / s.items.length);
    const bar = (it, i, x, y, w) => {
      const p = eo(seg(t, 0.35 + i * 0.14, 1.25 + i * 0.14)), best = it.value === hi;
      txt(cx, it.name, x, y, 42, look.ink, { align: 'left', max: w - 300, alpha: seg(t, 0.25 + i * 0.14, 0.5 + i * 0.14) });
      txt(cx, `${Number((it.value * p).toFixed(Number.isInteger(it.value) ? 0 : 1)).toLocaleString('en-US')}${s.unit || ''}`, x + w, y, 42, best ? look.accent : look.dim, { align: 'right', max: 280 });
      cx.fillStyle = look.track; cx.beginPath(); cx.roundRect(x, y + 38, w, 46, 23); cx.fill();
      cx.save(); cx.fillStyle = look.colors ? hue(i + 5)[0] : best ? look.accent : look.dim;
      if (best && look.glow) { cx.shadowColor = look.accent; cx.shadowBlur = 36; }
      cx.beginPath(); cx.roundRect(x, y + 38, Math.max(46, w * it.value / hi * p), 46, 23); cx.fill(); cx.restore();
    };
    if (flat) {
      const { head, body } = split(s), under = s.source ? 50 : 0;
      headline(cx, s.title, head, t);
      inBox(cx, { ...body, h: body.h - under, cy: body.cy - under / 2 }, s.items.length * 150 - 30, w => s.items.forEach((it, i) => bar(it, i, 0, 26 + i * 150, w)), { most: 1.3 });
      if (s.source) txt(cx, s.source, body.mid, body.y + body.h - 16, 28, look.dim, { font: MONO, max: body.w });
      return;
    }
    heading(cx, s.title, 420, t);
    s.items.forEach((it, i) => bar(it, i, 80, 640 + i * gap, W - 160));
    if (s.source) txt(cx, s.source, W / 2, 1345, 28, look.dim, { font: MONO });
  },
  chart(cx, s, t) {
    const up = s.data.at(-1) >= s.data[0];
    const box = flat && area(s);
    chartCloseup(cx, s.data, eo(seg(t, 0.15, Math.min(1.7, s.len * 0.7))), { ...(flat ? { w: W, y: box.y + 145, h: box.h - 145 - (s.source ? 85 : 0), px: fit(cx, s.label, box.w, { px: 88, min: 30, maxLines: 1 }).px } : { y: 640, h: 640 }), color: !up ? look.alarm : look.colors ? look.accent : look.good, label: s.label, source: s.source });
  },
  list(cx, s, t) {
    const step = Math.min(0.55, (s.len - 1) / s.items.length);
    const item = (it, i, x, y, w) => {
      const at = 0.4 + i * step, k = eo(seg(t, at, at + 0.3));
      if (k <= 0) return;
      cx.save(); cx.globalAlpha = k; cx.translate((1 - k) * 220, 0);
      panel(cx, x, y - 60, w, 122, { r: 28, shadow: 30 });
      tick(cx, x + 75, y, 34, t - at - 0.1, look.accent);
      txt(cx, it, x + 145, y, 46, look.ink, { align: 'left', max: w - 180 });
      cx.restore();
    };
    if (flat) {
      const { head, body } = split(s);
      headline(cx, s.title, head, t);
      inBox(cx, body, s.items.length * 145 - 23, w => s.items.forEach((it, i) => item(it, i, 0, 60 + i * 145, w)));
      return;
    }
    heading(cx, s.title, 430, t);
    s.items.forEach((it, i) => item(it, i, 70, 660 + i * 150, W - 140));
  },
  steps(cx, s, t) {
    const rows = s.rows.map(r => (typeof r === 'string' ? { label: r } : r));
    const high = 130 + rows.length * 150;
    if (flat) inBox(cx, area(s), high, w => settings(cx, w / 2, high / 2, w, s.title, rows, seg(t, 0.4, s.len - 0.3) * rows.length), { most: 1.1 });
    else settings(cx, W / 2, 880, 920, s.title, rows, seg(t, 0.4, s.len - 0.3) * rows.length);
  },
  terminal(cx, s, t) {
    const K = codeKit(cx, 1, { accent: LOOKS.dark.accent }), shown = [];
    const typedLen = s.lines.filter(l => l.startsWith('$ ')).reduce((n, l) => n + l.length, 0), outs = s.lines.length;
    const z = flat ? 1.5 : 1, box = flat ? zoomed(area(s), z) : { cy: 880 }, full = W / z, w = flat ? Math.min(box.w, 1400 / z) : 960;
    const px = Math.min(clamp(Math.floor((w - 80) / (0.602 * Math.max(...s.lines.map(l => l.length + 1)))), flat ? 13 : 22, flat ? 32 : 50), flat ? Math.floor((box.h - 130) / (s.lines.length * 1.55)) : 50);
    const cps = Math.max(24, typedLen / Math.max(0.5, s.len - 1 - outs * 0.16));
    let at = 0.3;
    for (const l of s.lines) {
      if (t < at) break;
      if (l.startsWith('$ ')) { const part = K.typed(l, t, at, cps); shown.push({ s: part + (part.length < l.length && t % 0.5 < 0.3 ? '▌' : ''), color: '#fff', px }); at += l.length / cps + 0.12; }
      else { shown.push({ s: l, color: /^(✓|✔|ok|done)/i.test(l) ? K.colors.add : '#9aa4b5', px }); at += 0.16; }
    }
    const h = 130 + s.lines.length * px * 1.55;
    if (flat) cx.scale(z, z);
    K.terminal({ x: (full - w) / 2, y: box.cy - h / 2, w, h, title: s.title || 'zsh', lines: shown, k: seg(t, 0, 0.3) });
  },
  code(cx, s, t) {
    const K = codeKit(cx, 1, { accent: LOOKS.dark.accent }), code = Array.isArray(s.code) ? s.code : s.code.split('\n');
    const z = flat ? 1.5 : 1, box = flat ? zoomed(area(s), z) : { cy: 880, h: 940 }, full = W / z, w = flat ? Math.min(box.w, 1500 / z) : 980;
    const px = clamp(Math.floor((w - 130) / (0.602 * Math.max(...code.map(l => l.length)))), flat ? 17 : 20, flat ? 28 : 37);
    const h = clamp(110 + code.length * px * 1.64, flat ? 200 : 300, box.h), from = clamp(s.from ?? 1, 1, code.length), to = clamp(s.to ?? code.length, from, code.length);
    if (flat) cx.scale(z, z);
    K.codeView({ file: s.file, code, x: (full - w) / 2, y: box.cy - h / 2, w, h, from, to, added: s.added || [], t, t0: 0.2, k: seg(t, 0, 0.3), px });
  },
  countdown(cx, s, t) {
    const land = Math.min(s.len * 0.5, clamp(s.len * 0.3, 0.6, 1.4)), each = (s.len - land) / s.from, n = Math.floor(t / each), after = t - s.from * each;
    const box = flat ? area(s) : { x: 70, y: 300, w: 940, h: s.words.length ? 1080 : 1180, mid: W / 2 }, strip = s.title ? (flat ? 120 : 190) : 0, h = box.h - strip, cy = box.y + strip + h / 2, R = Math.min(360, h * 0.46);
    if (s.title) headline(cx, s.title, { ...box, h: strip - 20, cy: box.y + strip / 2 - 10 }, t, { px: flat ? 72 : 92, min: 30, maxLines: wide ? 1 : 2 });
    if (n < s.from) {
      const at = t - n * each, text = String(s.from - n), k = lerp(1.45, 1, eo(at / Math.min(0.28, each * 0.5)));
      cx.save(); cx.translate(box.mid, cy); cx.lineWidth = R * 0.075; cx.lineCap = 'round';
      cx.strokeStyle = look.track; cx.beginPath(); cx.arc(0, 0, R, 0, 7); cx.stroke();
      cx.strokeStyle = look.accent; if (look.glow) { cx.shadowColor = look.accent; cx.shadowBlur = 30; }
      cx.beginPath(); cx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, 1 - at / each)); cx.stroke(); cx.shadowBlur = 0;
      cx.scale(k, k); txt(cx, text, 0, R * 0.03, R * (text.length > 1 ? 0.9 : 1.2), look.ink, { alpha: seg(at, 0, 0.12), glow: look.glow ? 20 : 0 });
      cx.restore();
      return;
    }
    const [dx, dy] = shake(after, 0.02, 16), p = eo(seg(after, 0, 0.8));
    cx.save(); cx.translate(box.mid + dx, cy + dy);
    for (let i = 0; i < 3; i++) { const q = eo(seg(after, i * 0.08, 0.7 + i * 0.08)); if (q > 0 && q < 1) { cx.globalAlpha = (1 - q) * 0.7; cx.strokeStyle = look.accent; cx.lineWidth = 18 * (1 - q); cx.beginPath(); cx.arc(0, 0, R * (0.5 + q * 1.1), 0, 7); cx.stroke(); } }
    for (let i = 0; i < 18; i++) {                                     // bits that fly out of the last number
      const a = i * 2.4, far = R * (0.5 + (i * 37 % 10) / 9) * p * 1.3, size = 12 + i * 7 % 12;
      cx.save(); cx.globalAlpha = 1 - seg(after, 0.35, 0.95); cx.fillStyle = look.colors ? hue(i)[0] : [look.accent, look.hot, look.good][i % 3];
      cx.translate(Math.cos(a) * far, Math.sin(a) * far + after * after * 120); cx.rotate(after * 5 + i); cx.fillRect(-size / 2, -size / 2, size, size); cx.restore();
    }
    cx.globalAlpha = 1;
    const k = pop(after); cx.scale(k, k); lines(cx, fit(cx, s.text, box.w, { px: 230, min: 40, maxLines: 3, maxH: h * 0.9 }), 0, 0, look.accent, { max: box.w, glow: look.glow ? 24 : 0 });
    cx.restore();
  },
  timeline(cx, s, t) {
    const n = s.events.length, step = Math.min(0.8, (s.len - 1.1) / n), box = flat ? area(s) : { x: 80, y: 300, w: 920, h: s.words.length ? 1080 : 1180, mid: W / 2 }, strip = flat ? 125 : 210, y0 = box.y + strip + (flat ? 15 : 30), h = box.h - strip - (flat ? 15 : 30);
    headline(cx, s.title, { ...box, h: strip - 15, cy: box.y + strip / 2 - 8 }, t, { px: flat ? 76 : 92, maxLines: wide ? 1 : 2 });
    const start = i => 0.35 + i * step, color = i => (look.colors ? hue(i)[0] : look.accent);
    const dot = (x, y, i) => { const k = pop(t - start(i)); if (k <= 0) return; cx.save(); cx.translate(x, y); cx.scale(k, k); cx.fillStyle = color(i); if (look.glow) { cx.shadowColor = color(i); cx.shadowBlur = 26; } cx.beginPath(); cx.arc(0, 0, 22, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.fillStyle = look.ground; cx.beginPath(); cx.arc(0, 0, 9, 0, 7); cx.fill(); cx.restore(); };
    const reach = clamp((t - start(0)) / (step * (n - 1)), 0, 1);       // how far the line has come, first dot to last
    const rail = (x0, y0, x1, y1) => { cx.lineWidth = 8; cx.lineCap = 'round'; cx.strokeStyle = look.track; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); if (reach > 0) { cx.strokeStyle = look.accent; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(lerp(x0, x1, reach), lerp(y0, y1, reach)); cx.stroke(); } };
    if (wide) {
      const col = Math.min(560, box.w / n), x = i => box.mid + (i - (n - 1) / 2) * col, whens = fitAll(cx, s.events.map(e => e.date), col - 30, { px: 44, min: 20, maxLines: 2, maxH: 90, font: MONO }), whats = fitAll(cx, s.events.map(e => e.text), col - 40, { px: 64, min: 22, maxLines: 6, maxH: h - 185 });
      const tall = b => Math.max(...b.map(v => v.lines.length * v.px * 1.14)), ry = y0 + Math.max(0, (h - tall(whens) - tall(whats) - 95) * 0.45) + tall(whens) + 45;
      rail(x(0), ry, x(n - 1), ry);
      s.events.forEach((e, i) => {
        const k = eo(seg(t, start(i) + 0.05, start(i) + 0.4)); dot(x(i), ry, i);
        if (k <= 0) return;
        const when = whens[i], what = whats[i];
        lines(cx, when, x(i), ry - 45 - when.lines.length * when.px * 0.57, color(i), { font: MONO, alpha: k, max: col - 30 });
        lines(cx, what, x(i), ry + 50 + what.lines.length * what.px * 0.57 + (1 - k) * 40, look.ink, { alpha: k, max: col - 40 });
      });
      return;
    }
    const row = Math.min(flat ? 200 : 260, h / n), x = box.x + 34, tx = x + 66, w = box.x + box.w - tx, top = y0 + (h - row * n) / 2, datePx = Math.min(flat ? 36 : 42, row * 0.24), y = i => top + i * row + datePx * 0.7;
    const whens = fitAll(cx, s.events.map(e => e.date), w, { px: datePx, min: 20, maxLines: 1, font: MONO }), whats = fitAll(cx, s.events.map(e => e.text), w, { px: 72, min: 22, maxLines: 3, maxH: row - datePx * 1.5 - 18 });
    rail(x, y(0), x, y(n - 1));
    s.events.forEach((e, i) => {
      const k = eo(seg(t, start(i) + 0.05, start(i) + 0.4)); dot(x, y(i), i);
      if (k <= 0) return;
      const what = whats[i], push = (1 - k) * 90;
      lines(cx, whens[i], tx + push, y(i), color(i), { font: MONO, align: 'left', alpha: k, max: w });
      lines(cx, what, tx + push, y(i) + datePx * 0.8 + 4 + what.lines.length * what.px * 0.57, look.ink, { align: 'left', alpha: k, max: w });
    });
  },
  table(cx, s, t) {
    const box = flat ? area(s) : { x: 60, y: 300, w: 960, h: s.words.length ? 1080 : 1180, mid: W / 2 }, strip = flat ? 125 : 200, n = s.columns.length, count = s.rows.length + 1;
    headline(cx, s.title, { ...box, h: strip - 20, cy: box.y + strip / 2 - 10 }, t, { px: flat ? 76 : 92, maxLines: wide ? 1 : 2 });
    const w = Math.min(box.w, 1500), rh = Math.min(flat ? 125 : 165, (box.h - strip - 10) / count), h = rh * count, x0 = box.mid - w / 2, y0 = box.y + strip + (box.h - strip - h) / 2, cw = w / n;
    const inn = eo(seg(t, 0.1, 0.45)), step = Math.min(0.28, (s.len * 0.5) / count), lit = eo(seg(t, 0.55 + count * step, 0.95 + count * step)), c = (s.column ?? 0) - 1, r = (s.row ?? 0) - 1, both = c >= 0 && r >= 0;
    cx.save(); cx.globalAlpha *= inn; cx.translate(0, (1 - inn) * 90);
    panel(cx, x0, y0, w, h, { r: 40, shadow: 40 });
    cx.beginPath(); cx.roundRect(x0, y0, w, h, 40); cx.save(); cx.clip();
    cx.fillStyle = look.accent + '22'; cx.fillRect(x0, y0, w, rh);
    cx.fillStyle = look.track; for (let i = 1; i < count; i++) cx.fillRect(x0, y0 + i * rh - 1.5, w, 3);
    cx.restore();
    if (lit > 0 && (c >= 0 || r >= 0)) {
      const bx = c >= 0 ? x0 + c * cw : x0, bw = c >= 0 ? cw : w, by = r >= 0 ? y0 + (r + 1) * rh : y0, bh = r >= 0 ? rh : h, grow = both ? pop(t - 0.55 - count * step) : 1, edge = both ? 6 : 0;
      cx.save(); cx.globalAlpha *= lit; cx.translate(bx + bw / 2, by + bh / 2); cx.scale(grow, grow);
      cx.beginPath(); cx.roundRect(-bw / 2 + edge, -bh / 2 + edge, bw - edge * 2, bh - edge * 2, both ? 24 : 40);
      cx.fillStyle = both ? look.accent : look.accent + '2E'; if (look.glow) { cx.shadowColor = look.accent; cx.shadowBlur = both ? 40 : 0; } cx.fill(); cx.shadowBlur = 0;
      if (!both) { cx.strokeStyle = look.accent; cx.lineWidth = 7; cx.stroke(); }
      cx.restore();
    }
    const sized = (row, px) => fitAll(cx, row, cw - 56, { px, min: 20, maxLines: 3, maxH: rh - 20 }), top = sized(s.columns, 50), body = sized(s.rows.flat(), 50);
    const cell = (v, i, j, color, block) => {
      if (String(v).trim() === '') return;
      const k = eo(seg(t, 0.3 + j * step, 0.6 + j * step)), left = i === 0, room = cw - 56;
      lines(cx, block, left ? x0 + 36 : x0 + (i + 0.5) * cw, y0 + (j + 0.5) * rh + (1 - k) * 24, color, { align: left ? 'left' : 'center', alpha: k, max: room });
    };
    s.columns.forEach((v, i) => cell(v, i, 0, look.accent, top[i]));
    s.rows.forEach((row, j) => row.forEach((v, i) => cell(v, i, j + 1, both && i === c && j === r && lit > 0.5 ? '#FFFFFF' : i ? look.ink : look.dim, body[j * n + i])));
    cx.restore();
  },
  post(cx, s, t, art) {
    const { w, h, pad, textW, block, th, pic, side } = art, box = postBox(s), inn = eo(seg(t, 0, 0.45)), x = -w / 2 + pad, y = -h / 2 + pad;
    cx.save(); cx.globalAlpha *= inn; cx.translate(box.mid, box.cy + (1 - inn) * 160 + Math.sin(t * 1.6) * 6); cx.rotate((1 - inn) * 0.04);
    panel(cx, -w / 2, -h / 2, w, h, { r: 44, shadow: 50 });
    cx.save(); cx.beginPath(); cx.roundRect(-w / 2, -h / 2, w, h, 44); cx.clip(); cx.fillStyle = look.accent; cx.fillRect(-w / 2, -h / 2, 12, h); cx.restore();
    const k = pop(t - 0.2);
    cx.save(); cx.translate(x + 48, y + 48); cx.scale(k, k); cx.rotate(-0.06); cx.fillStyle = look.accent; cx.beginPath(); cx.roundRect(-48, -48, 96, 96, 26); cx.fill(); txt(cx, [...s.name.trim()][0].toUpperCase(), 0, 3, 54, '#FFFFFF'); cx.restore();
    const nameW = textW - 126, name = fit(cx, s.name, nameW, { px: 48, min: 24, maxLines: 1 });
    lines(cx, name, x + 126, y + (s.handle ? 28 : 48), look.ink, { align: 'left', max: nameW });
    if (s.handle) lines(cx, fit(cx, s.handle, nameW, { px: 32, min: 20, maxLines: 1, font: MONO }), x + 126, y + 76, look.dim, { align: 'left', font: MONO, max: nameW });
    const pace = Math.min(0.16, (s.len * 0.45) / block.lines.length), lh = block.px * 1.14;
    block.lines.forEach((l, i) => { const p = eo(seg(t, 0.35 + i * pace, 0.7 + i * pace)); txt(cx, l, x, y + 128 + lh * (i + 0.5) + (1 - p) * 26, block.px, look.ink, { align: 'left', alpha: p, max: textW }); });
    if (pic) {
      const p = eo(seg(t, 0.45 + block.lines.length * pace * 0.5, 0.95 + block.lines.length * pace * 0.5));
      cx.save(); cx.globalAlpha *= p; cx.drawImage(pic, side ? w / 2 - pad - art.pw : x, side ? -art.ph / 2 : y + 128 + th + 30 + (1 - p) * 40); cx.restore();
    }
    if (s.sub) {
      const low = h / 2 - pad - 16, a = seg(t, 0.8, 1.1);
      cx.save(); cx.globalAlpha *= a; cx.fillStyle = look.track; cx.fillRect(x, low - 38, textW, 3); cx.restore();
      lines(cx, fit(cx, s.sub, textW, { px: 32, min: 20, maxLines: 1, font: MONO }), x, low + 2, look.dim, { align: 'left', font: MONO, alpha: a, max: textW });
    }
    cx.restore();
  },
  end(cx, s, t) {
    const [dx, dy] = shake(t, 0.2, 16);
    cx.translate(dx, dy);
    if (flat) {
      const box = area(s), block = fit(cx, s.text, box.w, { px: 120, min: 40, maxLines: wide ? 2 : 3, maxH: box.h - 200 - (s.sub ? 110 : 0) }), high = block.lines.length * block.px * 1.14;
      const sub = s.sub && fit(cx, s.sub, box.w, { px: 44, min: 26, maxLines: 2, font: MONO }), low = sub ? sub.lines.length * sub.px * 1.14 + 25 : 0, top = box.cy - (190 + high + low) / 2, k = pop(t - 0.25);
      tick(cx, W / 2, top + 80, 75, t - 0.05, look.accent);
      cx.save(); cx.translate(W / 2, top + 190 + high / 2); cx.scale(k, k); lines(cx, block, 0, 0, look.ink, { max: box.w }); cx.restore();
      if (sub) lines(cx, sub, W / 2, top + 190 + high + 25 + (low - 25) / 2, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9), max: box.w });
      return;
    }
    tick(cx, W / 2, 590, 110, t - 0.05, look.accent);
    const k = pop(t - 0.25);
    cx.save(); cx.translate(W / 2, 870); cx.scale(k, k); lines(cx, fit(cx, s.text, 920, { px: 124, maxLines: 3 }), 0, 0, look.ink); cx.restore();
    if (s.sub) lines(cx, fit(cx, s.sub, 920, { px: 46, min: 26, maxLines: 2, font: MONO }), W / 2, 1140, look.accent, { font: MONO, alpha: seg(t, 0.6, 0.9) });
  },
};

function tagRow(c, tags = [], x, y, right) {
  for (const tag of tags) {
    c.font = `30px ${MONO}`;
    const tw = c.measureText(tag).width + 44;
    if (x + tw > right) break;
    c.fillStyle = look.accent + '33'; c.beginPath(); c.roundRect(x, y, tw, 60, 30); c.fill();
    txt(c, tag, x + tw / 2, y + 31, 30, look.accent, { font: MONO });
    x += tw + 16;
  }
}

/** Sprites are painted once, before the first frame. */
const PREPARE = {
  chat(s) {
    const probe = document.createElement('canvas').getContext('2d');
    const stack = (most, y = 0) => {
    const bubbles = s.messages.map(m => {
      const block = fit(probe, m.text, most, { px: 48, min: 30, maxLines: 4 });
      probe.font = `${block.px}px ${FONT}`;
      const b = { block, y, w: Math.max(...block.lines.map(l => probe.measureText(l).width)) + 84, h: block.lines.length * block.px * 1.14 + 52 };
      y += b.h + 28;
      return b;
    });
    return { bubbles, height: y - (flat ? 28 : 0) };
    };
    if (!flat) return stack(640);
    const { body } = split(s, true, 110);
    for (let k = 1.1; ; k -= 0.05) { const w = body.w / k, art = stack(w * 0.68); if (art.height * k <= body.h || k < 0.4) return { ...art, k, w }; }
  },
  photo(s, { photos, clips }, i) {
    const live = s.type === 'clip', photo = live ? clips.get(i) : photos.get(s.src), iw = photo?.videoWidth || photo?.naturalWidth || (live ? 9 : 4), ih = photo?.videoHeight || photo?.naturalHeight || (live ? 16 : 5), { maxH, maxW } = photoBox(s);
    const paint = (c, x, y, w, h, r) => {
      c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
      const k = Math.max(w / iw, h / ih);
      if (photo) c.drawImage(photo, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k);
      else {
        c.fillStyle = look.card; c.fillRect(x, y, w, h); c.fillStyle = look.accent + '33'; c.fillRect(x, y, w, h);
        txt(c, live ? 'Add a clip' : 'Add a photo', x + w / 2, y + h / 2 - 30, 60, look.ink, { max: w - 60 }); txt(c, s.src.slice(0, 40), x + w / 2, y + h / 2 + 40, 30, look.dim, { font: MONO, max: w - 60 });
      }
      c.restore();
    };
    // A clip is painted again for every frame, a photo once.
    const made = (w, h, draw) => { const img = sprite(w, h, live ? () => {} : draw); return { img, ...(live && { paint() { const c = img.getContext('2d'); c.clearRect(0, 0, w, h); draw(c, w, h); } }) }; };
    if (s.frame === 'full') return live ? { live, cover: (c, x, y, w, h) => paint(c, x, y, w, h, 0) } : made(W * 1.125, H * 1.125, (c, w, h) => paint(c, 0, 0, w, h, 0));
    if (s.frame === 'phone') {
      const h = maxH, w = Math.round(h * 0.49);
      return made(w + 80, h + 80, c => {
        panel(c, 40, 40, w, h, { fill: '#14141C', stroke: 'rgba(255,255,255,.25)', r: 64, shadow: 36 });
        paint(c, 54, 54, w - 28, h - 28, 52);
        c.fillStyle = '#14141C'; c.beginPath(); c.roundRect(w / 2 + 40 - 55, 70, 110, 28, 14); c.fill();
      });
    }
    const k = Math.min((flat ? maxW - 28 : maxW) / iw, (maxH - 28) / ih), w = Math.round(iw * k), h = Math.round(ih * k);
    return made(w + 108, h + 108, c => { panel(c, 40, 40, w + 28, h + 28, { r: 44, shadow: 36 }); paint(c, 54, 54, w, h, 32); });
  },
  post(s, { photos }) {
    const probe = document.createElement('canvas').getContext('2d'), box = postBox(s), photo = photos.get(s.src), has = showsPhoto(s), side = wide && has, pad = 56;
    const iw = photo?.naturalWidth || 4, ih = photo?.naturalHeight || 3, w = wide ? (side ? Math.min(1560, box.w) : Math.min(1240, box.w)) : box.w, textW = side ? Math.round(w * 0.52) - pad : w - pad * 2;
    const foot = s.sub ? 76 : 0, room = box.h - pad * 2 - 128 - foot, block = fit(probe, s.text, textW, { px: has && !side ? 58 : 80, min: 22, maxLines: 14, maxH: has && !side ? room * 0.48 : room }), th = Math.ceil(block.lines.length * block.px * 1.14);
    const pw = side ? w - textW - pad * 2 - 50 : textW, free = side ? box.h - pad * 2 : room - th - 30, ph = has ? Math.round(Math.min(free, pw * ih / iw)) : 0;
    const h = side ? Math.max(ph + pad * 2, pad * 2 + 128 + th + foot) : pad * 2 + 128 + th + foot + (has ? ph + 30 : 0);
    const draw = (c, a, b) => {
      c.beginPath(); c.roundRect(0, 0, a, b, 30); c.clip();
      const k = Math.max(a / iw, b / ih);
      if (photo) { c.drawImage(photo, (a - iw * k) / 2, (b - ih * k) / 2, iw * k, ih * k); return; }
      c.fillStyle = look.accent + '33'; c.fillRect(0, 0, a, b); txt(c, 'Add a photo', a / 2, b / 2, 54, look.ink, { max: a - 40 });
    };
    return { w, h, pad, textW, block, th, side, pw, ph, pic: has && sprite(pw, ph, draw) };
  },
  clip(s, media, i) { return PREPARE.photo(s, media, i); },
  title(s) {
    const probe = document.createElement('canvas').getContext('2d'), box = flat ? area(s) : { w: 940 }, block = fit(probe, s.text.toUpperCase(), box.w, { px: 190, maxLines: flat ? 3 : 4, ...(flat && { maxH: box.h - (s.sub ? 130 : 20) }) });
    const img = sprite(box.w + 60, Math.ceil(block.lines.length * block.px * 1.14 + 40), (c, w, h) => lines(c, block, w / 2, h / 2, l => (look.colors && l % 2 ? hue(l >> 1)[0] : look.ink), { max: box.w + 60 }));
    return { img, dots: particles(img, 10) };
  },
  card(s) {
    if (flat) {
      const box = area(s), cw = (wide ? 1240 : 900) + 60, ch = Math.min(box.h, 660) + 30;
      return { img: sprite(cw, ch, (c, w, h) => {
        panel(c, 30, 30, w - 60, h - 60, { r: 48, shadow: 30, stroke: look.accent });
        const x = 90, room = w - 180, tags = s.tags?.length ? 95 : 0, free = h - 60 - 125 - tags - 30;      // between the short bar and the tags
        c.fillStyle = look.accent; c.beginPath(); c.roundRect(x, 85, 110, 14, 7); c.fill();
        const title = fit(c, s.title, room, { px: 104, min: 34, maxLines: 2, maxH: s.sub ? free * 0.58 : free }), th = title.lines.length * title.px * 1.14;
        lines(c, title, x, 125 + th / 2, look.ink, { align: 'left', max: room });
        if (s.sub) { const sub = fit(c, s.sub, room, { px: 44, min: 26, maxLines: 3, maxH: free - th - 15, font: MONO }); lines(c, sub, x, 125 + th + 25 + sub.lines.length * sub.px * 0.57, look.dim, { align: 'left', font: MONO, max: room }); }
        tagRow(c, s.tags, x, h - 135, w - 80);
      }) };
    }
    const img = sprite(900, 720, (c, w, h) => {
      panel(c, 30, 30, w - 60, h - 60, { r: 48, shadow: 30, stroke: look.accent });
      c.fillStyle = look.accent; c.beginPath(); c.roundRect(90, 100, 110, 14, 7); c.fill();
      const next = lines(c, fit(c, s.title, 700, { px: 104, maxLines: 2 }), 90, 250, look.ink, { align: 'left' });
      if (s.sub) lines(c, fit(c, s.sub, 710, { px: 44, min: 28, maxLines: 3, font: MONO }), 90, Math.max(420, next + 40), look.dim, { align: 'left', font: MONO });
      tagRow(c, s.tags, 90, h - 150, w - 80);
    });
    return { img };
  },
};

const loading = new Map();
/** Load every photo in a script: Map of src → image. `resolve` turns a src into a URL. Photos that fail are left out. */
export async function loadPhotos(doc, resolve = src => src) {
  const found = new Map();
  if (problems(doc).length) return found;
  await Promise.all(doc.scenes.filter(showsPhoto).map(async ({ src }) => {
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

/** `photos` comes from loadPhotos(), `clips` from loadClips() in clips.js: scene number → a video standing at the right frame.
 *  `missing` lists the files a script names but that did not load. The canvas should have the shape of sizeOf(doc). */
export function createPlayer(canvas, doc, { photos = new Map(), clips = new Map() } = {}) {
  const wrong = problems(doc);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const { scenes, dur } = timeline(doc), cx = canvas.getContext('2d');
  const { colors } = LOOKS[doc.look || 'dark'];
  const setLook = i => (useShape(doc), useLook(doc.look || 'dark', {
    ...(colors && { accent: colors[i % colors.length][0] }),
    ...(doc.accent && { accent: doc.accent, colors: colors?.map(c => [doc.accent, ...c.slice(1)]) }),
  }));
  const art = scenes.map((s, i) => { setLook(i); return PREPARE[s.type]?.(s, { photos, clips }, i); });
  const missing = [...new Set(scenes.filter((s, i) => (showsPhoto(s) && !photos.has(s.src)) || (s.type === 'clip' && !clips.has(i))).map(s => s.src))];

  function draw(time) {
    const t = clamp(time, 0, dur - 1e-6), i = Math.max(0, scenes.findLastIndex(s => s.t0 <= t)), s = scenes[i], local = t - s.t0;
    setLook(i);
    cx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const aim = flat ? { cxp: W / 2, cyp: area(s).cy } : {}, full = ['photo', 'clip'].includes(s.type) && s.frame === 'full', scene = () => DRAW[s.type](cx, s, local, art[i]);
    if (colors) {
      pastel(cx, t, hue(i));
      cx.save();
      if (!s.words.length && !full && !flat) { cx.translate(W / 2, 960); cx.scale(1.04, 1.04); cx.translate(-W / 2, s.type === 'swap' ? -850 : -870); }   // no captions: use the room below
      shot(cx, local, s.len, scene, { push: 0.03, ...aim });
      cx.restore();
      const left = s.len - local;
      if (i < scenes.length - 1 && left < 0.2) sweep(cx, 1 - left / 0.2, [hue(i + 1)[1], hue(i + 1)[0]]);
      else if (i && local < 0.3) sweep(cx, 1 + local / 0.3, [hue(i)[1], hue(i)[0]]);
    } else {
      stage(cx, t, { W, H });
      shot(cx, local, s.len, scene, { ...aim, ...(flat && { push: 0.03 }) });
    }
    if (s.words.length) captions(cx, s.words, local, flat ? { x: W / 2, y: H - 105, max: W - 120, ...(wide && { size: 4 }) } : { y: 1500 });
    if (doc.handle) txt(cx, doc.handle, W / 2, flat ? 62 : 150, 34, full ? '#FFFFFF' : look.dim, { font: MONO });
    cx.fillStyle = look.track; cx.fillRect(0, H - 12, W, 12);
    cx.fillStyle = look.accent; cx.fillRect(0, H - 12, W * t / dur, 12);
  }
  return { dur, scenes, clips, draw, missing };
}
