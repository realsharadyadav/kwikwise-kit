// The start of the film: how it works, for somebody who has never made a video. Hindi, big pictures, one thing at a time.
// Seconds here are the same seconds as in VOICE in music.py.
import { clamp, lerp, seg, eo, eio, pop, hand, cursor as arrow } from './kit.js';

export const INTRO = 32;
const SITE = ['realsharadyadav.github.io', '/kwikwise-kit'];
const INK = '#0C1419', FIRE = '#FF5A2E', SOFT = '#5B7180', WHITE = '#FFFFFF', HINDI = '"Film Hindi"';
const NAME = 'मोहन की दुकान', WHEN = 'कल सुबह 9 बजे';
const letters = s => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)].map(g => g.segment);
const [NAMES, WHENS] = [letters(NAME), letters(WHEN)];

export function createIntro({ cx, W, H, V, kit, docs }) {
  const P = V ? { x: 540, y: 1180, k: 1.16 } : { x: 1370, y: 548, k: 0.86 };       // the phone: middle and size
  const pw = 560, ph = 1120;
  const words = (str, x, y, px, color, { align = V ? 'center' : 'left', alpha = 1, max = V ? 980 : 900 } = {}) => {
    if (alpha <= 0) return;
    cx.save(); cx.globalAlpha *= clamp(alpha); cx.font = `800 ${px}px ${HINDI}`; cx.textAlign = align; cx.textBaseline = 'alphabetic'; cx.fillStyle = color;
    const w = cx.measureText(str).width; if (w > max) cx.font = `800 ${px * max / w}px ${HINDI}`;
    cx.fillText(str, x, y); cx.restore();
  };
  const box = (x, y, w, h, r, fill, shade = 0) => { cx.save(); if (shade) { cx.shadowColor = `rgba(20,50,70,${shade})`; cx.shadowBlur = 50; cx.shadowOffsetY = 18; } cx.fillStyle = fill; cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); cx.restore(); };
  const disc = (x, y, r, fill) => { cx.fillStyle = fill; cx.beginPath(); cx.arc(x, y, Math.max(0, r), 0, 7); cx.fill(); };
  const at = (x, y, k, draw) => { if (k <= 0) return; cx.save(); cx.translate(x, y); cx.scale(k, k); draw(); cx.restore(); };
  const art = (img, x, y, w, h, r) => { cx.save(); cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.clip(); const k = Math.max(w / img.width, h / img.height); cx.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k); cx.restore(); };
  const triangle = (x, y, r, fill) => { cx.fillStyle = fill; cx.strokeStyle = fill; cx.lineJoin = 'round'; cx.lineWidth = r * 0.3; cx.beginPath(); cx.moveTo(x - r * 0.5, y - r * 0.7); cx.lineTo(x + r * 0.75, y); cx.lineTo(x - r * 0.5, y + r * 0.7); cx.closePath(); cx.fill(); cx.stroke(); };
  const check = (x, y, r, p) => { disc(x, y, r, '#17A56B'); cx.save(); cx.strokeStyle = WHITE; cx.lineWidth = r * 0.24; cx.lineCap = cx.lineJoin = 'round'; cx.setLineDash([r * 2, r * 2]); cx.lineDashOffset = r * 2 * (1 - p); cx.beginPath(); cx.moveTo(x - r * 0.42, y + r * 0.02); cx.lineTo(x - r * 0.1, y + r * 0.34); cx.lineTo(x + r * 0.46, y - r * 0.32); cx.stroke(); cx.restore(); };

  function ground() {
    const g = cx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#E8F1F6'); g.addColorStop(1, '#BCD0DC'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  }
  /** One person: head, hair, moustache or not, shirt. (0, 0) is the chin. */
  function person(x, y, k, { shirt = '#2F6DB5', skin = '#B9784C', moustache = true, hair = 'short', joy = 0, t = 0, arm = 0 } = {}) {
    at(x, y - joy * Math.abs(Math.sin(t * 7)) * 14, k, () => {
      if (hair === 'long') box(-74, -152, 148, 214, 70, '#20140F');
      cx.fillStyle = shirt; cx.beginPath(); cx.moveTo(-150, 260); cx.quadraticCurveTo(-150, 48, -40, 34); cx.lineTo(40, 34); cx.quadraticCurveTo(150, 48, 150, 260); cx.closePath(); cx.fill();
      box(-26, -20, 52, 70, 24, '#9F6440');
      if (arm) { cx.save(); cx.strokeStyle = shirt; cx.lineWidth = 54; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(118, 130); cx.lineTo(180, lerp(200, 30, arm)); cx.stroke(); disc(188, lerp(210, 0, arm), 30, skin); cx.restore(); }
      disc(-66, -62, 15, skin); disc(66, -62, 15, skin); box(-66, -140, 132, 154, 62, skin);
      cx.fillStyle = '#20140F'; cx.beginPath(); cx.moveTo(-70, -74); cx.quadraticCurveTo(-80, -164, 0, -164); cx.quadraticCurveTo(80, -164, 70, -74); cx.quadraticCurveTo(54, -116, 6, -114); cx.quadraticCurveTo(-50, -112, -70, -74); cx.fill();
      const blink = t % 2.7 < 0.11 ? 0.12 : 1;
      for (const s of [-1, 1]) { cx.save(); cx.translate(s * 27, -66); cx.scale(1, blink); disc(0, 0, 8.5, INK); cx.restore(); }
      if (hair === 'long') disc(0, -92, 6, '#D0282E');
      if (moustache) { cx.strokeStyle = '#20140F'; cx.lineWidth = 11; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(-30, -28); cx.quadraticCurveTo(-14, -42, 0, -35); cx.quadraticCurveTo(14, -42, 30, -28); cx.stroke(); }
      cx.strokeStyle = '#6B2F22'; cx.lineWidth = 6; cx.lineCap = 'round'; cx.beginPath(); cx.arc(0, -28, 22, 0.5, Math.PI - 0.5); cx.stroke();
    });
  }
  /** A small shop, seen from the front. (0, 0) is the middle of the counter's top edge. */
  function shop(x, y, k, t) {
    at(x, y, k, () => {
      box(-400, -400, 800, 700, 18, '#F7E3C4', 0.25); box(-360, -240, 720, 260, 8, '#5A3A28');
      for (const [i, c] of ['#E8B43A', '#C9482F', '#3E8E62', '#E8B43A', '#3F77B8', '#C9482F'].entries()) { const u = -322 + i * 62 + (i > 2 ? 288 : 0); box(u, -150, 44, 66, 10, c); box(u + 5, -164, 34, 18, 5, '#F3F0EA'); }
      box(-340, -86, 190, 10, 4, '#8A5D3F'); box(150, -86, 190, 10, 4, '#8A5D3F');
      person(0, -92, 0.84, { t });
      box(-420, 0, 840, 300, 14, '#B9713F'); box(-440, -18, 880, 42, 12, '#8E5230');
      box(-400, -400, 800, 104, [18, 18, 0, 0], INK); words(NAME, 0, -328, 66, WHITE, { align: 'center' });
      for (let i = 0; i < 10; i++) { const s = i % 2 ? WHITE : FIRE; cx.fillStyle = s; cx.beginPath(); cx.moveTo(-420 + i * 84, -300); cx.lineTo(-336 + i * 84, -300); cx.lineTo(-336 + i * 84, -240); cx.arc(-378 + i * 84, -240, 42, 0, Math.PI); cx.closePath(); cx.fill(); }
      for (const [u, c] of [[-290, '#E8B43A'], [-180, '#3E8E62'], [200, '#C9482F'], [300, '#E8B43A']]) { disc(u, -34, 30, c); disc(u - 32, -28, 26, c); disc(u + 32, -28, 26, c); box(u - 66, -30, 132, 34, 8, '#7B4A2C'); }
    });
  }
  const phone = draw => { box(-pw / 2 - 16, -ph / 2 - 16, pw + 32, ph + 32, 78, INK, 0.45); cx.save(); cx.beginPath(); cx.roundRect(-pw / 2, -ph / 2, pw, ph, 62); cx.clip(); cx.fillStyle = '#DCE8EF'; cx.fillRect(-pw / 2, -ph / 2, pw, ph); draw(); cx.restore(); box(-62, -ph / 2 + 14, 124, 30, 15, INK); };

  // ---------- what the phone shows: the kit's own templates, and its editor made large ----------
  const TILES = [['quiz', -262, -468], ['day', 10, -468], ['tips', -262, 8], ['chat', 10, 8]], tw = 252, th = 448;
  const PLAY = [-194, -262], REC = [194, -262], FIELD = [[-250, 130], [-250, 320]], view = { x: -108, y: -462, w: 216, h: 384 };
  const typed = t => [t < 11.7 ? null : NAMES.slice(0, Math.ceil(seg(t, 11.7, 13) * NAMES.length)).join(''), t < 13.35 ? null : WHENS.slice(0, Math.ceil(seg(t, 13.35, 14.5) * WHENS.length)).join('')];
  const mine = t => { const [a, b] = typed(t), doc = docs.day, first = { ...doc.scenes[0], text: a || 'आपका नाम', sub: b || 'दिन और समय' }; return { ...doc, handle: undefined, scenes: [first, ...doc.scenes.slice(3, 4).map(s => ({ ...s, title: 'खुलने वाली है', text: 'आइए!' }))] }; };
  const key = t => `mine ${typed(t).join('|')}`;
  function gallery(t) {
    for (const [i, [name, x, y]] of TILES.entries()) {
      const p = pop(t - 7.05 - i * 0.09, 2, 9), chosen = i === 1 ? seg(t, 9.1, 9.3) : 0;
      at(x + tw / 2, y + th / 2, p * (1 + chosen * 0.05), () => { if (chosen) box(-tw / 2 - 12, -th / 2 - 12, tw + 24, th + 24, 38, FIRE); art(kit(`tile ${name}`, docs[name], 1 + (t - 7) * 0.3, 360), -tw / 2, -th / 2, tw, th, 28); });
    }
  }
  function editor(t) {
    const press = Math.max(seg(t, 19.1, 19.22) - seg(t, 19.3, 19.5), 0), busy = seg(t, 19.3, 20.5);
    box(view.x, view.y, view.w, view.h, 24, '#000', 0.3);
    art(kit(key(t), mine(t), t < 16.6 ? 1.5 : 1.5 + busy * 0.4, 540), view.x, view.y, view.w, view.h, 24);
    disc(...PLAY, 52, WHITE); triangle(...PLAY, 24, INK);
    const glow = t > 16.9 && t < 19.2 ? (t * 1.5) % 1 : 0;
    if (glow) { cx.save(); cx.globalAlpha = 1 - glow; cx.strokeStyle = FIRE; cx.lineWidth = 9; cx.beginPath(); cx.arc(...REC, 62 + glow * 44, 0, 7); cx.stroke(); cx.restore(); }
    at(...REC, 1 - press * 0.12, () => { disc(0, 0, 62, INK); if (busy && busy < 1) box(-17, -17, 34, 34, 8, FIRE); else disc(0, 0, 24, '#FF4A33'); });
    if (busy > 0) { cx.save(); cx.strokeStyle = FIRE; cx.lineWidth = 11; cx.lineCap = 'round'; cx.beginPath(); cx.arc(...REC, 72, -Math.PI / 2, -Math.PI / 2 + busy * Math.PI * 2); cx.stroke(); cx.restore(); }
    const values = typed(t);
    for (const [i, [x, y]] of FIELD.entries()) {
      const now = i ? t > 13.25 && t < 14.8 : t > 11.5 && t <= 13.25, str = values[i];
      words(['नाम', 'कब'][i], x + 6, y - 22, 40, SOFT, { align: 'left' });
      if (now) box(x - 6, y - 6, 512, 122, 30, FIRE); box(x, y, 500, 110, 26, WHITE);
      words(str || (now ? '' : 'यहाँ लिखिए'), x + 28, y + 74, 54, str ? INK : '#9DB0BC', { align: 'left', max: 440 });
      if (now && t % 0.6 < 0.36) { cx.font = `800 54px ${HINDI}`; cx.fillStyle = FIRE; cx.fillRect(x + 34 + (str ? Math.min(440, cx.measureText(str).width) : 0), y + 24, 6, 62); }
    }
  }

  // ---------- words beside the phone ----------
  const side = V ? 540 : 120;
  function step(n, a, b, t, from, to) {
    const p = pop(t - from, 2, 8), out = eio(seg(t, to - 0.25, to)); if (p <= 0 || out >= 1) return;
    cx.save(); cx.globalAlpha *= 1 - out;
    if (V) { at(540, 150, p, () => { disc(0, 0, 88, FIRE); words(String(n), 0, 46, 136, WHITE, { align: 'center' }); }); words(a, side, 350 + (1 - eo((t - from) / 0.35)) * 40, 118, INK, { alpha: seg(t, from, from + 0.2) }); words(b, side, 452, 62, SOFT, { alpha: seg(t, from + 0.3, from + 0.6) }); }
    else { at(210, 300, p, () => { disc(0, 0, 100, FIRE); words(String(n), 0, 52, 154, WHITE, { align: 'center' }); }); words(a, side, 575 + (1 - eo((t - from) / 0.35)) * 40, 148, INK, { alpha: seg(t, from, from + 0.2) }); words(b, side, 690, 70, SOFT, { alpha: seg(t, from + 0.3, from + 0.6) }); }
    cx.restore();
  }
  /** Three small marks that fill, so it is always clear how much is left. */
  function marks(t) { const a = seg(t, 7, 7.3) * (1 - seg(t, 20.3, 20.6)); if (!a) return; cx.save(); cx.globalAlpha = a; for (let i = 0; i < 3; i++) { const on = t > [7, 10.1, 16.7][i], x = V ? 400 + i * 100 : 120 + i * 110; box(x, V ? 490 : 790, V ? 80 : 90, 14, 7, on ? FIRE : '#9DB5C2'); } cx.restore(); }

  function finger(t) {
    const spots = [[6.9, [330, 700]], [8.9, [134, -200]], [9.7, [134, -200]], [11.4, [40, 222]], [13, [40, 222]], [13.3, [40, 412]], [15, [40, 412]], [16.5, [300, 640]], [17.3, [300, 640]], [18.9, REC], [20, REC], [20.6, [420, 700]]];
    const i = spots.findLastIndex(s => s[0] <= t); if (i < 0 || i === spots.length - 1) return;
    const [a, from] = spots[i], [b, to] = spots[i + 1], p = eio(seg(t, a, b)), click = Math.max(...[9.05, 11.45, 13.28, 19.12].map(c => (t > c && t < c + 0.4 ? (t - c) / 0.4 : 0)));
    hand(cx, lerp(from[0], to[0], p), lerp(from[1], to[1], p), { scale: 1.25, click });
  }

  return function draw(t) {
    ground();
    // 0-3.2: a shopkeeper with a wish
    if (t < 3.6) {
      const out = eio(seg(t, 3.1, 3.5)), x = V ? 540 : 1340, y = V ? 1420 : 720, k = V ? 1.14 : 0.98;
      cx.save(); cx.translate(0, out * H); shop(x, y + (1 - pop(t + 0.35, 2.2, 7)) * 200, k, t);
      cx.restore();
      cx.save(); cx.globalAlpha = 1 - out;
      if (V) { words('वीडियो बनाना है?', 540, 330, 138, INK, { alpha: seg(t, 0.25, 0.5) }); words('अपनी दुकान का, अपने काम का', 540, 450, 66, SOFT, { alpha: seg(t, 0.9, 1.2) }); }
      else { words('वीडियो', side, 440, 190, INK, { alpha: seg(t, 0.25, 0.5) }); words('बनाना है?', side, 640, 190, FIRE, { alpha: seg(t, 0.5, 0.75) }); words('अपनी दुकान का, अपने काम का', side, 770, 60, SOFT, { alpha: seg(t, 1, 1.3), max: 760 }); }
      const u = pop(t - 0.9, 2, 7), bx = V ? 800 : x + 330, by = V ? 730 : 150;
      if (V) at(bx, by, u, () => { box(-150, -110, 300, 200, 70, WHITE, 0.3); disc(-110, 130, 24, WHITE); disc(-150, 180, 13, WHITE); triangle(0, -10, 52, FIRE); });
      cx.restore();
    }
    // 3.2-6.8: three things, no more
    if (t > 3.1 && t < 7) {
      const out = eio(seg(t, 6.6, 6.95)); cx.save(); cx.globalAlpha = 1 - out;
      const rest = 1 - eio(seg(t, 4.6, 4.95)); words('बहुत आसान है', W / 2, (V ? 360 : 250) + rest * (V ? 620 : 330), V ? 150 : 150, INK, { align: 'center', alpha: seg(t, 3.3, 3.6), max: V ? 960 : 1500 }); words('बस 3 काम', W / 2, V ? 520 : 400, V ? 120 : 112, FIRE, { align: 'center', alpha: seg(t, 4.9, 5.1) });
      const icons = [() => { for (const [x, y] of [[-46, -46], [10, -46], [-46, 10], [10, 10]]) box(x, y, 40, 40, 9, INK); }, () => { cx.save(); cx.rotate(Math.PI / 4); box(-17, -66, 34, 92, 6, INK); box(-17, -84, 34, 14, 5, FIRE); cx.fillStyle = INK; cx.beginPath(); cx.moveTo(-17, 32); cx.lineTo(17, 32); cx.lineTo(0, 64); cx.fill(); cx.restore(); }, () => { disc(0, 0, 58, INK); disc(0, 0, 23, '#FF4A33'); }];
      icons.forEach((icon, i) => { const x = V ? 540 : 480 + i * 480, y = V ? 760 + i * 370 : 700, name = ['चुनिए', 'लिखिए', 'दबाइए'][i];
        at(x, y, pop(t - 5 - i * 0.32, 2, 8), () => { if (V) { box(-400, -150, 800, 300, 56, WHITE, 0.25); cx.save(); cx.translate(-235, 0); cx.scale(1.35, 1.35); icon(); cx.restore(); words(name, -90, 44, 124, INK, { align: 'left', max: 450 }); } else { box(-200, -190, 400, 400, 60, WHITE, 0.25); cx.save(); cx.translate(0, -50); cx.scale(1.35, 1.35); icon(); cx.restore(); words(name, 0, 160, 92, INK, { align: 'center' }); } }); });
      cx.restore();
    }
    // 7-20.6: the phone
    if (t > 6.8 && t < 20.9) {
      const up = pop(t - 6.8, 1.8, 7);
      step(1, 'वीडियो चुनिए', 'जो अच्छा लगे, उसे छुइए', t, 7, 10); step(2, 'अपनी बात लिखिए', t > 14.2 ? 'वीडियो अपने आप बदल गया' : 'नाम और समय', t, 10, 16.6); step(3, 'गोल बटन दबाइए', t > 19.3 ? 'वीडियो बन रहा है…' : 'बस, इतना ही', t, 16.6, 20.6); marks(t);
      const away = eio(seg(t, 20.5, 20.9));
      at(P.x, P.y + (1 - up) * H * 0.8 + away * H, P.k, () => { phone(() => {
        const s = eio(seg(t, 9.65, 10)); cx.save(); cx.translate(-s * pw, 0); if (s < 1) gallery(t); cx.restore(); cx.save(); cx.translate((1 - s) * pw, 0); if (s > 0) editor(t); cx.restore(); }); finger(t); });
    }
    // 20.5-23.5: the finished video, large; then it goes to everybody
    if (t > 20.45 && t < 25.6) {
      const p = pop(t - 20.5, 2, 7), go = eio(seg(t, 23.45, 23.9)), gone = eio(seg(t, 25.25, 25.55)), h = V ? 1330 : 920, w = h * 9 / 16, x = lerp(V ? 540 : 1370, V ? 540 : 960, go), y = lerp(V ? 1130 : 540, V ? 700 : 440, go), k = lerp(1, V ? 0.5 : 0.52, go), film = kit('mine done', mine(99), t < 22 ? 1.2 + (t - 20.5) * 0.3 : 2.5 + (t - 22) * 1.5, 760);
      cx.save(); cx.globalAlpha = 1 - gone;
      words('वीडियो तैयार!', V ? 540 : side, V ? 270 : 520, V ? 150 : 150, INK, { alpha: seg(t, 20.8, 21.1) * (1 - go) });
      if (!V) words('आपके फ़ोन में आ गया', side, 640, 70, SOFT, { alpha: seg(t, 21.4, 21.7) * (1 - go) }); else words('आपके फ़ोन में आ गया', 540, 380, 66, SOFT, { alpha: seg(t, 21.4, 21.7) * (1 - go) });
      words('सबको भेजिए', W / 2, V ? 250 : 145, V ? 160 : 130, INK, { align: 'center', alpha: seg(t, 23.7, 23.95) });
      const folk = [{ shirt: '#C9482F', moustache: false, hair: 'long', skin: '#C4875A' }, { shirt: '#3E8E62' }, { shirt: '#7A4FA3', moustache: false, skin: '#A86A42' }];
      folk.forEach((f, i) => { const fx = V ? 200 + i * 340 : 480 + i * 480, fy = V ? 1620 : 920, q = pop(t - 23.7 - i * 0.1, 2, 8), d = eio(seg(t, 24 + i * 0.12, 24.5 + i * 0.12)); if (q <= 0) return;
        person(fx, fy + (1 - q) * 500, V ? 1 : 0.9, { ...f, t: t + i * 0.2, joy: d >= 1 ? 1 : 0 });
        if (d > 0) { const mw = V ? 150 : 124, mh = mw * 16 / 9, mx = lerp(x, fx + (V ? 0 : 165), d), my = lerp(y, fy - (V ? 340 : 110), d) - Math.sin(d * Math.PI) * 90; box(mx - mw / 2 - 7, my - mh / 2 - 7, mw + 14, mh + 14, 24, INK, 0.3); art(film, mx - mw / 2, my - mh / 2, mw, mh, 18); } });
      at(x, y, p * k, () => { box(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 54, INK, 0.45); art(film, -w / 2, -h / 2, w, h, 42); const c = pop(t - 20.95, 2.2, 8); if (c > 0) at(w / 2 - 20, -h / 2 + 30, c, () => check(0, 0, 84, seg(t, 21.05, 21.3))); });
      cx.restore();
    }
    // 25.5-31: what it costs, and where it is
    if (t > 25.4) {
      const p = pop(t - 25.5, 2, 8), up = eio(seg(t, 27.5, 27.9));
      at(W / 2, lerp(V ? 930 : 480, V ? 560 : 300, up), p * lerp(1, 0.62, up), () => words('₹0', 0, V ? 150 : 110, V ? 560 : 480, FIRE, { align: 'center' }));
      words('एक भी पैसा नहीं', W / 2, lerp(V ? 1270 : 800, V ? 800 : 500, up), lerp(130, V ? 104 : 92, up), INK, { align: 'center', alpha: seg(t, 25.8, 26.1), max: V ? 960 : 1500 });
      const q = pop(t - 27.75, 2, 8), w = V ? 980 : 1500, y = V ? 1190 : 790;
      words('इस पते पर जाइए', W / 2, y - (V ? 170 : 135), V ? 84 : 72, SOFT, { align: 'center', alpha: seg(t, 27.7, 28) });
      at(W / 2, y, q, () => {
        box(-w / 2, V ? -125 : -85, w, V ? 290 : 170, 54, INK, 0.35);
        if (V) { words(SITE[0], 0, -8, 86, WHITE, { align: 'center', max: 900 }); words(SITE[1], 0, 108, 100, FIRE, { align: 'center', max: 900 }); }
        else words(SITE.join(''), 0, 24, 84, WHITE, { align: 'center', max: 1400 });
      });
    }
  };
}
