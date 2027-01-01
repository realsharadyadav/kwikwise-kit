// The launch film. frame(t) draws second t; the same t always gives the same picture, as in the kit.
// One idea holds it together: a pair of braces. Words go in between them, and a video comes out.
import { clamp, lerp, seg, eo, eio, hash, pop, shake, odometer, swarm, particles, sprite, hand, cursor as arrow } from './kit.js';
import { createPlayer, loadPhotos } from '../src/player.js';
import { sizeOf } from '../src/script.js';
import { TYPES, CUTS } from './scenes.js';
import { createIntro, INTRO } from './intro.js';

export const BEAT = 0.5, BEATS = 92, DUR = INTRO + BEATS * BEAT;
const V = new URLSearchParams(location.search).has('tall'), W = V ? 1080 : 1920, H = V ? 1920 : 1080;
const INK = '#F4F8FA', DIM = '#8197A4', DARK = '#0C1419', FIRE = '#FF5A2E', PAPER = '#DBE7EE', COAL = '#0C1419';
const BIG = '"Film Black"', MONO = '"Film Mono"';
const canvas = document.querySelector('canvas'); canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d');
const HINDI = 'U+0900-097F, U+200C-200D, U+20B9, U+25CC';
const pick = (wide, tall) => (V ? tall : wide);

// ---------- small tools ----------
function text(str, x, y, px, color, { font = BIG, align = 'left', alpha = 1, max, track = font === BIG ? -0.025 : -0.02, weight = font === BIG ? '' : '600 ' } = {}) {
  if (alpha <= 0) return 0;
  cx.save(); cx.globalAlpha *= clamp(alpha); cx.textBaseline = 'alphabetic'; cx.textAlign = align; cx.fillStyle = color;
  cx.font = `${weight}${px}px ${font}`; cx.letterSpacing = `${px * track}px`;
  let w = cx.measureText(str).width;
  if (max && w > max) { px *= max / w; cx.font = `${weight}${px}px ${font}`; cx.letterSpacing = `${px * track}px`; w = max; }
  cx.fillText(str, x, y); cx.restore();
  return w;
}
const widthOf = (str, px, font = BIG) => { cx.save(); cx.font = `${font === BIG ? '' : '600 '}${px}px ${font}`; cx.letterSpacing = `${px * (font === BIG ? -0.025 : -0.02)}px`; const w = cx.measureText(str).width; cx.restore(); return w; };
/** A line that rises out of its own baseline, letter by letter, and leaves the same way. */
function rise(str, x, y, px, color, t, { out = Infinity, align = 'left', step = 0.018, font = BIG } = {}) {
  if (t <= 0 || t >= out + 0.3) return;
  const total = widthOf(str, px, font); let left = align === 'center' ? x - total / 2 : x;
  cx.save(); cx.beginPath(); cx.rect(0, y - px * 0.95, W, px * 1.24); cx.clip();
  [...str].forEach((c, i) => {
    const up = 1 - eo((t - i * step) / 0.34), gone = out === Infinity ? 0 : eio(seg(t, out, out + 0.26));
    text(c, left + widthOf(str.slice(0, i), px, font), y + up * px * 1.25 - gone * px * 1.25, px, color, { font });
  });
  cx.restore();
}
/** A brace as a line, so it can be any height. side -1 is "{", 1 is "}". (x, y) is the middle of its inner edge. */
function brace(x, y, h, side, color, k = 1) {
  const r = Math.min(h / 4, 58 * k), a = 46 * k;
  cx.save(); cx.translate(x + side * a * 0.9, y); cx.scale(-side, 1);
  cx.beginPath(); cx.moveTo(a * 0.85, -h / 2); cx.quadraticCurveTo(0, -h / 2, 0, -h / 2 + r); cx.lineTo(0, -r);
  cx.quadraticCurveTo(0, 0, -a * 0.85, 0); cx.quadraticCurveTo(0, 0, 0, r); cx.lineTo(0, h / 2 - r); cx.quadraticCurveTo(0, h / 2, a * 0.85, h / 2);
  cx.lineWidth = 20 * k; cx.lineJoin = 'round'; cx.lineCap = 'butt'; cx.strokeStyle = color; cx.stroke(); cx.restore();
}
function pair({ x, y, w, h, k = 1 }, color = FIRE, gap = 26) { brace(x - w / 2 - gap * k, y, h, -1, color, k); brace(x + w / 2 + gap * k, y, h, 1, color, k); }
/** A box that springs from one place to the next. keys: [beat, {x, y, w, h}] */
function follow(keys, b) {
  let i = keys.findLastIndex(k => k[0] <= b); if (i < 1) return { ...keys[Math.max(i, 0)][1] };
  const p = pop((b - keys[i][0]) * BEAT, 2.1, 9), from = keys[i - 1][1], to = keys[i][1];
  return Object.fromEntries(Object.keys(to).map(n => [n, lerp(from[n], to[n], p)]));
}
const fitted = (size, { x, y, w, h }) => { const [a, b] = sizeOf({ size }), k = Math.min(w / a, h / b); return { x, y, w: a * k, h: b * k }; };
function picture(img, { x, y, w, h }, r = 26, shade = 0.5) {
  cx.save(); cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2));
  if (shade) { cx.shadowColor = `rgba(0,0,0,${shade})`; cx.shadowBlur = 70; cx.shadowOffsetY = 26; cx.fillStyle = '#000'; cx.fill(); cx.shadowColor = 'transparent'; }
  cx.clip();
  const k = Math.max(w / img.width, h / img.height); cx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k); cx.restore();
}
function ground(color, glowAt, t, heat = 0.2) {
  cx.fillStyle = color; cx.fillRect(0, 0, W, H);
  if (!glowAt) return;
  const beat = Math.exp(-((t / BEAT) % 1) * 3.2), g = cx.createRadialGradient(...glowAt, 0, ...glowAt, 980);
  g.addColorStop(0, `rgba(74,140,172,${heat * 1.25 * (0.75 + 0.5 * beat)})`); g.addColorStop(1, 'rgba(74,140,172,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
}
/** A flood of colour from a point. */
function flood(color, x, y, p) { if (p <= 0) return; cx.fillStyle = color; cx.beginPath(); cx.arc(x, y, eio(p) * Math.hypot(W, H), 0, 7); cx.fill(); }

/** JSON in colour. */
function json(line, x, y, px, { ink = INK, key = DIM, alpha = 1 } = {}) {
  let left = x;
  for (const [part, name, str] of line.matchAll(/("[^"]*"?)(?=\s*:)|("[^"]*"?)|[^"]+/g)) { text(part, left, y, px, name ? key : str ? ink : key, { font: MONO, alpha }); left += widthOf(part, px, MONO); }
  return left;
}

// ---------- what has to be loaded ----------
const players = new Map();
let photos, clipArt, shots, log, shards;
/** A kit player on its own canvas, drawn at second t. */
function kit(name, doc, t, width) {
  let p = players.get(name);
  if (!p) {
    const c = document.createElement('canvas'), [a, b] = sizeOf(doc); c.width = width; c.height = Math.round(width * b / a);
    const clips = new Map(doc.scenes.flatMap((s, i) => (s.type === 'clip' ? [[i, clipArt]] : [])));
    players.set(name, p = { c, play: createPlayer(c, doc, { photos, clips }) });
  }
  p.play.draw(Math.min(t, p.play.dur - 0.16));                 // stop before the kit's own exit
  return p.c;
}
let intro;
export async function ready() {
  const face = (name, file, unicodeRange = 'U+0-10FFFF') => new FontFace(name, `url(fonts/${file}.woff2)`, { weight: '100 900', unicodeRange }).load().then(f => document.fonts.add(f));
  await Promise.all([face('Film Black', 'archivo-black'), face('Arial Black', 'archivo-black'), face('Film Mono', 'martian-mono'),
    face('Film Hindi', 'baloo-2-latin'), ...['Film Hindi', 'Arial Black', 'Menlo'].map(f => face(f, 'baloo-2-devanagari', HINDI))]);          // the kit's own fonts, with Hindi letters added
  const open = async name => (await fetch(`../examples/${name}.json`)).json(), [quiz, day, tips, chat] = await Promise.all(['t-quiz', 't-countdown', 't-tips', 't-chat'].map(open));
  intro = createIntro({ cx, W, H, V, kit, docs: { quiz, day, tips, chat } });
  photos = await loadPhotos({ scenes: [{ type: 'photo', src: 'sea.svg' }] }, s => `../examples/${s}`);
  clipArt = document.createElement('canvas'); clipArt.width = 540; clipArt.height = 960; Object.assign(clipArt, { videoWidth: 540, videoHeight: 960 });
  const ui = V ? 'ui/tall' : 'ui/wide'; log = await (await fetch(`${ui}/log.json`)).json();
  shots = await Promise.all(log.shots.map(async s => { const i = new Image(); i.src = `${ui}/${s.file}`; await i.decode(); return i; }));
  shards = particles(sprite(1000, 220, (c, w, h) => { c.font = `190px ${BIG}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('21', w / 2, h / 2); }), 8);
}

// ---------- the scenes ----------
const C = pick({ x: 1350, y: 540 }, { x: 540, y: 1110 }), ROOM = pick({ ...C, w: 720, h: 940 }, { ...C, w: 800, h: 1330 });
const panelOf = size => fitted(size, ROOM);

/** 0-8: two lines of text that say they are a video. */
function opening(b) {
  const t = b * BEAT, px = pick(64, 39), box = { x: W / 2, y: H / 2, w: pick(1210, 760), h: pick(330, 250), k: pick(1, 0.8) };
  ground(DARK);
  const full = ['"type": "title",', '"text": "This is a video."'], typed = Math.floor(seg(b, 1, 5) * (full[0].length + full[1].length));
  const open = pop(t - 0.05, 2.4, 9), x = box.x - box.w / 2 + pick(50, 24), lead = px * 1.9;
  const squeeze = eio(seg(b, 7, 8)), dim = seg(b, 5.4, 6);
  cx.save(); cx.translate(W / 2, H / 2); const z = 1 + 0.05 * seg(b, 0, 7) - 0.1 * squeeze; cx.scale(z, z); cx.translate(-W / 2, -H / 2);
  pair({ ...box, w: lerp(0, box.w, open) * (1 - squeeze * 0.9), h: box.h * (0.3 + 0.7 * open) });
  cx.save(); cx.translate(W / 2, 0); cx.scale(1 - squeeze, 1); cx.translate(-W / 2, 0);
  const l1 = full[0].slice(0, typed), l2 = full[1].slice(0, Math.max(0, typed - full[0].length)), y = H / 2 - lead / 2 + px * 0.36;
  json(l1, x, y, px, { alpha: 1 - dim * 0.75 });
  const end2 = json(l2, x, y + lead, px, { ink: dim ? FIRE : INK });
  const on = typed < 42 || Math.floor(b * 2) % 2 === 0, second = typed > full[0].length;
  if (on) { cx.fillStyle = FIRE; cx.fillRect((second ? end2 : x + widthOf(l1, px, MONO)) + 8, y + (second ? lead : 0) - px * 0.86, px * 0.14, px * 1.1); }
  cx.restore(); cx.restore();
}

const boxes = CUTS.map((b, i) => [b, panelOf(TYPES[i].doc.size)]);
boxes.unshift([7, { ...C, w: 20, h: 300 }]);
/** 8-28: the same braces, and now there is a video between them. */
function montage(b) {
  const i = CUTS.findLastIndex(c => c <= b), at = (b - CUTS[i]) * BEAT, { doc, from, rate } = TYPES[i], s = doc.scenes[0], box = follow(boxes, b);
  ground(DARK, [C.x, C.y], b * BEAT, 0.3);
  const [dx, dy] = shake(b * BEAT, CUTS[i] * BEAT, i ? 9 : 30, 0.25);
  cx.save(); cx.translate(dx, dy);
  picture(kit(`type${i}`, doc, from + at * rate, 810), box); pair(box);
  if (i === 0) { cx.fillStyle = INK; cx.globalAlpha = 1 - seg(at, 0, 0.16); cx.fillRect(-50, -50, W + 100, H + 100); cx.globalAlpha = 1; }
  cx.restore();
  // the word on the side, and the script it came from
  const left = pick(110, 90), y = pick(470, 290), px = pick(150, 150), room = pick(770, 900);
  const turn = eo(at / 0.2);
  text('"type":', left, y - px * 1.02, pick(34, 34), DIM, { font: MONO });
  cx.save(); cx.beginPath(); cx.rect(0, y - px * 0.86, W, px * 1.14); cx.clip();
  const size = n => Math.min(px, px * room / widthOf(TYPES[n].doc.scenes[0].type, px));
  if (i && turn < 1) text(TYPES[i - 1].doc.scenes[0].type, left, y - turn * px * 1.2, size(i - 1), INK);
  text(s.type, left, y + (1 - turn) * px * 1.2, size(i), i ? INK : FIRE); cx.restore();
  if (!V) source(s, left, 560, 25, 720, at);
}
/** The script of a scene, as it is, cut to the room there is. */
function source(s, x, y, px, room, at) {
  const fit = l => { while (widthOf(l, px, MONO) > room) l = `${l.slice(0, -4)}…`; return l; };
  Object.entries(s).filter(([k]) => !['type', 'sec'].includes(k)).slice(0, 6).forEach(([k, v], n) => json(fit(`"${k}": ${JSON.stringify(v)}`), x, y + n * px * 1.95, px, { ink: '#9FB3BF', alpha: seg(at, n * 0.03, 0.1 + n * 0.03) }));
}

/** 28-36: pull back, and all 21 run at once. */
function wall(b) {
  const at = (b - 28) * BEAT, w = pick(330, 300), h = w * 16 / 9, gap = 34, cols = pick(9, 7), rows = pick(5, 7);
  ground(DARK, [W / 2, H / 2], b * BEAT, 0.22);
  const art = TYPES.map(({ doc, rate }, i) => kit(`wall${i}`, { ...doc, size: '9:16' }, 0.35 + (at * Math.min(rate, 1.1) + hash(i) * 0.5) % 3.4, 330));
  const z = lerp(2.6, 1, eo(seg(at, 0, 1.5))) * (1 + 0.03 * at);
  cx.save(); cx.translate(W / 2, H / 2); cx.rotate(-0.2 * eo(seg(at, 0, 1.3))); cx.scale(z, z);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const drift = ((c % 2 ? 1 : -1) * at * 55), x = (c - (cols - 1) / 2) * (w + gap), y = (r - (rows - 1) / 2) * (h + gap) + drift;
    picture(art[(c * 4 + r * 9) % 21], { x, y, w, h }, 20, 0);
  }
  cx.restore();
  const veil = seg(at, 0.5, 0.9) * 0.74; cx.fillStyle = `rgba(12,20,25,${veil})`; cx.fillRect(0, 0, W, H);
  const k = at - 0.5; if (k <= 0) return;
  const px = pick(470, 470), [dx, dy] = shake(at, 1.0, 16, 0.3);
  cx.save(); cx.translate(dx, dy);
  odometer(cx, '21', W / 2, H / 2 - pick(90, 120), px, FIRE, k / 0.62, { font: BIG });
  rise('scene types', W / 2, H / 2 + pick(290, 250), pick(150, 138), INK, k - 0.3, { align: 'center' });
  cx.restore();
}

/** 36-50: one script, edited. The picture follows each edit. */
const EDITS = [[36, 'dark', '9:16'], [41, 'cream', '9:16'], [43, 'light', '9:16'], [45, 'light', '1:1'], [47, 'light', '16:9']];
const SKIN = { dark: [DARK, INK, DIM], cream: ['#F5EDDC', '#241A12', '#7d6c58'], light: ['#E6E5FF', '#20235A', '#747AA6'] };
const editRoom = pick(ROOM, { ...ROOM, y: 1150, h: 1180 });
const editBoxes = [[28, { ...fitted('9:16', editRoom), w: 20 }], ...EDITS.map(([b, , size]) => [b, fitted(size, editRoom)])];
function edit(b) {
  const i = EDITS.findLastIndex(e => e[0] <= b), [from, look, size] = EDITS[i], box = follow(editBoxes, b), before = EDITS[Math.max(0, i - 1)][1];
  const [bg, ink, key] = SKIN[look];
  const x = pick(110, 90), px = pick(37, 37), top = pick(600, 250), lead = px * pick(2.1, 1.9);
  ground(SKIN[before][0], look === 'dark' && [C.x, C.y], b * BEAT, 0.22);
  if (before !== look) flood(bg, x + 330, top + lead, seg((b - from) * BEAT, 0, 0.45));
  // the words: "a" goes, "my" comes
  const word = b < 38.6 ? 'a' : b < 38.9 ? '' : b < 39.2 ? 'm' : 'my', says = `This is ${word} video.`;
  const doc = { size, look, ...(look === 'dark' && { accent: FIRE }), scenes: [{ type: 'title', text: says, sec: 9 }] };
  const still = i ? 0.28 + (b - from) * BEAT * 1.5 : b < 38.6 ? 0.1 + (b - 36) * BEAT * 1.2 : 1.6 + (b - 38.6) * 0.3;
  picture(kit(`edit${i}${word}`, doc, still, pick(1000, 810)), box, 26, look === 'dark' ? 0.5 : 0.22); pair(box);
  const lines = [['"size": ', `"${size}"`, 45, 47], ['"look": ', `"${look}"`, 41, 43], ['"text": ', `"${says}"`, 38.6, 39.2]];
  lines.forEach(([k, v, e1, e2], n) => {
    const y = top + n * lead + 36, hot = Math.max(...[e1, e2].map(e => (b >= e - 0.5 ? 1 - seg(b, e + 0.7, e + 1.3) : 0))), kw = widthOf(k, px, MONO), vw = widthOf(v, px, MONO), a = seg(b, 36.2 + n * 0.25, 36.8 + n * 0.25);
    if (hot > 0) { cx.save(); cx.globalAlpha = hot; cx.fillStyle = FIRE; cx.beginPath(); cx.roundRect(x + kw - 12, y - px * 1.18, vw + 24, px * 1.66, 10); cx.fill(); cx.restore(); }
    text(k, x, y, px, key, { font: MONO, alpha: a }); text(v, x + kw, y, px, hot > 0.5 ? COAL : ink, { font: MONO, alpha: a });
  });
  if (!V) { rise('Change a word.', x, 330, 92, ink, (b - 36) * BEAT); rise('The video follows.', x, 440, 80, FIRE, (b - 38.6) * BEAT); }
  else rise('Change a word.', x, 180, 104, ink, (b - 36) * BEAT);
}

/** 50-66: the real page, photographed while it was used. The preview is drawn live by the same engine. */
function page(b) {
  const t = b * BEAT; ground(PAPER);
  const big = pick(210, 176), up = eio(seg(b, 53, 54.2)), mid = H / 2 + big * 0.3;
  rise('No AI?', W / 2, mid, big, COAL, (b - 50) * BEAT, { align: 'center', out: 0.85 });
  rise('Just type.', W / 2, mid, pick(250, 180), COAL, (b - 51.9) * BEAT, { align: 'center', out: 0.55 });
  if (b < 53) return;
  const lines = [[53.8, 'Pick a video.'], [56.2, 'Change the words.'], [61.9, 'Press record.'], [64, 'That’s your video.']];
  lines.forEach(([at, str], n) => rise(str, W / 2, pick(118, 250), pick(92, 94), COAL, (b - at) * BEAT, { align: 'center', out: n < 3 ? (lines[n + 1][0] - at) * BEAT - 0.24 : Infinity }));
  // which photo, where the pointer is
  const typing = log.shots.map((s, i) => [s, i]).filter(([s]) => s.step === 'type').map(([, i]) => i), rec = typing.at(-1) + 2;
  const n = b < 56 ? 0 : b < 61.7 ? typing[Math.min(typing.length - 1, Math.floor(seg(b, 56.7, 61.3) * typing.length))] : b < 62.7 ? rec - 1 : b < 64 ? rec : rec + 1, s = log.shots[n];
  const k = pick(1, 1.9), bw = log.width * k, bh = log.height * k, box = { x: W / 2, y: pick(625, 1130) + (1 - up) * H, w: bw, h: bh };
  // the camera leans in on the part that matters
  const aim = (at, z) => [at[0] + at[2] / 2, at[1] + at[3] / 2, z], all = [log.width / 2, log.height / 2, 1];
  const rects = Object.fromEntries(['gallery', 'type', 'typed'].map(x => [x, log.shots.find(y => y.step === x).at]));
  const stops = [[53, all], [54.6, [log.width * pick(0.64, 0.42), log.height * pick(0.45, 0.55), 1.14]], [56, pick([800, 400, 1.1], [240, 400, 1])], [61.7, pick([840, 440, 1.2], [270, 200, 1.15])], [64, pick([840, 440, 1.24], [270, 200, 1.15])]];
  const j = stops.findLastIndex(a => a[0] <= b), p = eio(seg(b, stops[j][0], stops[j][0] + 1.3)), cam = (stops[j - 1]?.[1] ?? all).map((v, m) => lerp(v, stops[j][1][m], p));
  const [fx, fy, z] = [clamp(cam[0], log.width / 2 / cam[2], log.width - log.width / 2 / cam[2]), clamp(cam[1], log.height / 2 / cam[2], log.height - log.height / 2 / cam[2]), cam[2]];
  cx.save(); cx.beginPath(); cx.roundRect(box.x - bw / 2, box.y - bh / 2, bw, bh, 30);
  cx.shadowColor = 'rgba(50,82,102,.42)'; cx.shadowBlur = 90; cx.shadowOffsetY = 34; cx.fillStyle = '#f6f6f4'; cx.fill(); cx.shadowColor = 'transparent'; cx.clip();
  cx.translate(box.x, box.y); cx.scale(k * z, k * z); cx.translate(-fx, -fy);
  cx.drawImage(shots[n], 0, 0, log.width, log.height);
  if (s.preview && s.words) {
    const [q, a1, a2, a3] = s.words, [x, y, w, h] = s.preview, rest = b < 62.7 ? 2 : 0;
    const quiz = { type: 'quiz', question: q, options: [a1, a2, a3], answer: 2, sec: 6 };
    const doc = { look: 'light', handle: '@you', scenes: [{ type: 'title', text: 'Can you get all three?', shatter: true, sec: 2.4 }, quiz, { type: 'end', text: 'How many did you get?', sec: 2.8 }] };
    const at = rest ? 2.4 + (b < 61.7 ? 1.5 + seg(b, 56.7, 61.7) * 1.3 : 3.2) : b < 64 ? 2.4 + 0.6 + seg(b, 62.7, 64) * 4.6 : 2.4 + 4.9;
    picture(kit(`page${q}|${a1}|${a2}|${a3}`, doc, at, 540), { x: x + w / 2, y: y + h / 2, w, h }, 18, 0);
  }
  // the pointer
  const tip = a => [a[0] + a[2] * 0.55, a[1] + a[3] * 0.5], go = (from, to, a, c) => { const q = eio(seg(b, a, c)); return [lerp(from[0], to[0], q), lerp(from[1], to[1], q)]; };
  const rest = [log.width * 0.62, log.height * 0.92], field = tip(rects.type), press = tip(rects.typed), tile = tip(rects.gallery);
  const clicks = [55.6, 56.5, 62.4], click = Math.max(...clicks.map(c => { const q = (b - c) * BEAT / 0.35; return q > 0 && q < 1 ? q : 0; }));
  const at = b < 55.6 ? go(rest, tile, 54.2, 55.4) : b < 61.3 ? go(tile, field, 55.9, 56.4) : go(field, press, 61.4, 62.2);
  const show = b < 57 ? 1 : b < 61.3 ? 1 - seg(b, 57, 57.4) : 1;
  cx.globalAlpha = show; (V ? hand : arrow)(cx, ...at, { scale: pick(0.42, 0.42), click }); cx.globalAlpha = 1;
  cx.restore();
  if (b > 64) chip(log.saved, (b - 64) * BEAT);
}
/** The file, landing. */
function chip(name, t) {
  const px = pick(50, 50), w = widthOf(name, px, MONO) + 190, h = 130, x = pick(760, 540), y = pick(840, 1610) - (1 - pop(t, 2.2, 8)) * 260, a = seg(t, 0, 0.08);
  cx.save(); cx.globalAlpha = a; cx.translate(x, y); cx.rotate(-0.045 * pop(t, 2, 6));
  cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 50; cx.shadowOffsetY = 20; cx.fillStyle = COAL; cx.beginPath(); cx.roundRect(-w / 2, -h / 2, w, h, 28); cx.fill(); cx.shadowColor = 'transparent';
  cx.fillStyle = FIRE; cx.beginPath(); cx.moveTo(-w / 2 + 52, -27); cx.lineTo(-w / 2 + 52, 27); cx.lineTo(-w / 2 + 98, 0); cx.closePath(); cx.fill();
  text(name, -w / 2 + 130, px * 0.34, px, INK, { font: MONO }); cx.restore();
}

/** 66-74: one link and a topic go to an AI, a link comes back. It is the real link for examples/moon.json. */
let moon; export const setMoon = m => { moon = m; };
const HOME = 'realsharadyadav.github.io/kwikwise-kit', TOPIC = 'Topic: fold paper to the moon';
function ai(b) {
  const x = pick(110, 90), box = follow([[65, { ...fitted('9:16', editRoom), w: 20 }], [70, fitted('9:16', editRoom)]], b), t = (b - 66) * BEAT;
  ground(DARK, [C.x, C.y], b * BEAT, 0.28 * seg(b, 69.5, 70.5));
  rise('Just give your AI', x, pick(220, 165), pick(92, 100), INK, t); rise('this link.', x, pick(325, 270), pick(92, 100), FIRE, t - 0.15);
  const px = pick(29, 29), top = pick(385, 312), w = widthOf(HOME, px, MONO) + 64, sent = TOPIC.slice(0, Math.floor(seg(b, 67.3, 68.4) * TOPIC.length));
  cx.save(); const p = pop((b - 66.7) * BEAT, 2.2, 9); cx.translate(x, top); cx.scale(p, p);
  cx.fillStyle = '#1E2A32'; cx.beginPath(); cx.roundRect(0, 0, w, 122, [34, 34, 34, 8]); cx.fill();
  text(HOME, 32, 50, px, FIRE, { font: MONO }); text(sent, 32, 96, px, INK, { font: MONO }); cx.restore();
  if (!V || b < 70) {                                              // the answer: a link with the whole video in it
    const link = `${HOME}/#v=${encodeURIComponent(JSON.stringify(moon))}`, per = Math.floor(pick(740, 900) / widthOf('0', 25, MONO)), shown = Math.floor(seg(b, 68.5, 69.9) * per * 10), hot = b > 69.9;
    for (let n = 0; n < 10; n++) text(link.slice(n * per, Math.min(shown, (n + 1) * per)), x, pick(575, 560) + n * 46, 25, hot ? FIRE : '#9FB3BF', { font: MONO, alpha: (1 - n * 0.095) });
  }
  if (b < 70) return;
  picture(kit('moon', moon, 0.9 + (b - 70) * BEAT * 4, 810), box); pair(box);
}

/** 74-82: what it does not ask for. */
const NOS = [[74, 'install.', DARK, INK], [76, 'account.', FIRE, COAL], [78, 'upload.', PAPER, COAL], [80, '', FIRE, COAL]];
function nos(b) {
  const i = NOS.findLastIndex(n => n[0] <= b), [at, word, bg, ink] = NOS[i], t = (b - at) * BEAT, [dx, dy] = shake(b, at, 14, 0.5);
  ground(bg); cx.save(); cx.translate(dx, dy);
  if (word) {
    const px = pick(272, 250), zoom = 1 + 0.06 * (1 - eo(t / 0.25)) + 0.015 * t;
    cx.translate(W / 2, H / 2); cx.scale(zoom, zoom); cx.translate(-W / 2, -H / 2);
    if (V) { text('No', 80, H / 2 - 30, px, ink); rise(word, 80, H / 2 + px * 0.9, Math.min(px, px * 920 / widthOf(word, px)), ink, t, { step: 0.012 }); }
    else { const full = widthOf(`No ${word}`, px), x = (W - full) / 2; text('No', x, H / 2 + px * 0.34, px, ink); rise(word, x + widthOf('No ', px), H / 2 + px * 0.34, px, ink, t, { step: 0.012 }); }
  } else {
    const px = pick(270, 200);
    rise('Free.', pick(W / 2, 80), H / 2 - pick(30, 130), px, ink, t, { align: pick('center', 'left') });
    rise(pick('Open source.', 'Open'), pick(W / 2, 80), H / 2 + pick(230, 90), pick(px * 0.82, px), ink, t - 0.25, { align: pick('center', 'left') });
    if (V) rise('source.', 80, H / 2 + 310, px, ink, t - 0.32);
  }
  cx.restore();
  if (word) text('It runs in your browser.', W / 2, H - pick(90, 240), pick(32, 36), ink, { font: MONO, align: 'center', alpha: 0.75 });
}

/** 82-92: the braces close on a name. */
function ending(b) {
  const t = (b - 82) * BEAT, px = pick(168, 118), name = 'kwikwise-kit', w = widthOf(name, px), y = H / 2 - pick(70, 90);
  ground(DARK, [W / 2, y], b * BEAT, 0.3);
  const p = pop(t, 1.9, 7), box = { x: W / 2, y, w: lerp(W * 1.3, w + pick(50, 16), p), h: lerp(H * 1.1, pick(270, 220), p), k: pick(1.1, 0.8) }, [dx, dy] = shake(t, 0.2, 14, 0.3);
  cx.save(); cx.translate(dx, dy);
  text(name, W / 2, y + px * 0.3, px, INK, { align: 'center', alpha: seg(t, 0.08, 0.2) }); pair(box);
  cx.restore();
  rise('Give a topic. Get a Short.', W / 2, y + pick(270, 270), pick(66, 62), FIRE, t - 0.75, { align: 'center' });
  const url = 'realsharadyadav.github.io/kwikwise-kit', n = Math.floor(seg(t, 1.5, 2.5) * url.length), ux = pick(40, 34), uw = widthOf(url, ux, MONO), uy = y + pick(390, 390);
  text(url.slice(0, n), W / 2 - uw / 2, uy, ux, INK, { font: MONO });
  if (n && (n < url.length || Math.floor(b * 2) % 2 === 0)) { cx.fillStyle = FIRE; cx.fillRect(W / 2 - uw / 2 + widthOf(url.slice(0, n), ux, MONO) + 8, uy - ux * 0.86, ux * 0.16, ux * 1.1); }
  text(pick('Every video in this film was drawn by the kit.', 'Every video here was drawn by the kit.'), W / 2, H - pick(80, 260), pick(24, 28), DIM, { font: MONO, align: 'center', alpha: seg(t, 2.7, 3.1) });
}

export async function frame(now) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
  if (now < INTRO - 1e-6) { intro(now); if (now > INTRO - 0.4) flood(DARK, W / 2, H / 2, seg(now, INTRO - 0.4, INTRO)); return; }
  const t = now - INTRO, b = t / BEAT + 1e-6;
  if (b >= 28 && b < 36) {                                        // the clip inside the wall is a kit video too
    const c = kit('inner', TYPES[1].doc, 0.5 + (b - 28) * 0.5, 540); clipArt.getContext('2d').drawImage(c, 0, 0);
  }
  (b < 8 ? opening : b < 28 ? montage : b < 36 ? wall : b < 50 ? edit : b < 58 ? ai : b < 74 ? page : b < 82 ? nos : ending)(b < 50 || b >= 74 ? b : b < 58 ? b + 16 : b - 8);      // the AI part and the page part keep their own clocks
  // one colour runs into the next
  if (b > 35.6 && b < 36.4) { cx.fillStyle = `rgba(12,20,25,${1 - Math.abs(b - 36) / 0.4})`; cx.fillRect(0, 0, W, H); }
  if (b > 49.3 && b < 50) flood(DARK, C.x, C.y, seg(b, 49.3, 50) * 0.999);
  if (b > 57.3 && b < 58) flood(PAPER, C.x, C.y, seg(b, 57.3, 58) * 0.999);
  if (b > 73.5 && b < 74) { cx.fillStyle = DARK; cx.fillRect(0, H * (1 - eio(seg(b, 73.5, 74))), W, H); }
}
