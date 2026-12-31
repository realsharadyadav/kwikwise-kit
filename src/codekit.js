// Code pieces: a terminal, a code view with lit lines, a tool-call card and a file panel.
// S scales the 1080-wide grid; k (0..1) expands a piece into view.
import { clamp, lerp, seg, eo, back } from './anim.js';

export function codeKit(cx, S, c = {}) {
  const C = { accent: '#ffc83d', ink: '#f4f6fa', dim: '#7b8494', code: '#cfd6e4', add: '#3ddc84', red: '#ff5b5b', ...c };
  const UI = c.ui || '-apple-system, "SF Pro Display", "Helvetica Neue", sans-serif', MONO = c.mono || 'Menlo, Consolas, "DejaVu Sans Mono", monospace';
  const font = (px, w = 600, fam = UI) => `${w} ${Math.round(px * S)}px ${fam}`;

  function txt(s, x, y, px, color, { w = 600, fam = UI, align = 'center', alpha = 1, base = 'middle' } = {}) {
    cx.save(); cx.globalAlpha *= alpha; cx.font = font(px, w, fam); cx.fillStyle = color; cx.textAlign = align; cx.textBaseline = base;
    cx.fillText(s, x * S, y * S); cx.restore();
  }
  const tw = (s, px, w = 600, fam = UI) => { cx.save(); cx.font = font(px, w, fam); const v = cx.measureText(s).width / S; cx.restore(); return v; };
  function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x * S, y * S, w * S, h * S, r * S); }
  // a raised dark surface: 1 px light border, inner top highlight, soft shadow
  function surface(x, y, w, h, { r = 18, step = 1, alpha = 1, edge = null } = {}) {
    cx.save(); cx.globalAlpha *= alpha;
    cx.shadowColor = 'rgba(0,0,0,0.55)'; cx.shadowBlur = 40 * S; cx.shadowOffsetY = 14 * S;
    cx.fillStyle = ['#12161d', '#171c24', '#1d232d'][step - 1]; rr(x, y, w, h, r); cx.fill();
    cx.shadowColor = 'transparent';
    cx.strokeStyle = edge || 'rgba(255,255,255,0.08)'; cx.lineWidth = (edge ? 2 : 1) * S; rr(x, y, w, h, r); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,0.05)'; cx.beginPath(); cx.moveTo((x + r) * S, (y + 1) * S); cx.lineTo((x + w - r) * S, (y + 1) * S); cx.stroke();
    cx.restore();
  }
  // UI expand: grows from its centre with a small overshoot
  function expand(k, x, y, fn) {
    if (k <= 0) return; const s = k >= 1 ? 1 : lerp(0.86, 1, back(k, 1.3));
    cx.save(); cx.globalAlpha *= clamp(k * 3); cx.translate(x * S, y * S); cx.scale(s, s); cx.translate(-x * S, -y * S); fn(); cx.restore();
  }
  const pop = (t, at, d = 0.22) => clamp(seg(t, at, at + d) * 1.0001);
  const typed = (s, t, t0, cps = 38) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
  function wrap(s, px, maxw, fam = MONO, w = 400) {
    const out = []; let cur = '';
    for (const word of String(s).split(' ')) { const tryS = cur ? cur + ' ' + word : word; if (tw(tryS, px, w, fam) > maxw && cur) { out.push(cur); cur = word; } else cur = tryS; }
    if (cur) out.push(cur); return out;
  }

  // terminal window; lines: [{s, color?, px?, ui?, w?}] already cut to what is visible (use typed() for typing)
  function terminal({ x, y, w, h, title = 'zsh', lines = [], k = 1 }) {
    expand(k, x + w / 2, y + h / 2, () => {
      surface(x, y, w, h, { step: 1 });
      cx.fillStyle = '#0d1016'; rr(x, y, w, 52, 18); cx.fill(); cx.fillRect(x * S, (y + 34) * S, w * S, 18 * S);
      [C.red, C.accent, C.add].forEach((col, i) => { cx.fillStyle = col; cx.globalAlpha = .7; cx.beginPath(); cx.arc((x + 28 + i * 22) * S, (y + 26) * S, 6 * S, 0, 7); cx.fill(); cx.globalAlpha = 1; });
      txt(title, x + w / 2, y + 27, 18, C.dim, { fam: MONO, w: 400 });
      let yy = y + 96;
      for (const l of lines) {
        if (yy > y + h - 20) break;
        txt(l.s, x + 36, yy, l.px || 26, l.color || C.ink, { fam: l.ui ? UI : MONO, w: l.w || 400, align: 'left' }); yy += (l.px || 26) * 1.55;
      }
    });
  }

  // the real file with line numbers; from..to lit (scrolls to keep them centred), `added` lines marked + in green
  function codeView({ file, code, x, y, w, h, from, to, added = [], t = 0, t0 = 0, k = 1, px = 22 }) {
    const CODE = Array.isArray(code) ? code : String(code).split('\n'), ADD = new Set(added);
    expand(k, x + w / 2, y + h / 2, () => {
      surface(x, y, w, h, { step: 1 });
      txt(file, x + 32, y + 32, 18, C.dim, { fam: MONO, w: 400, align: 'left' });
      if (ADD.size) txt(`+${ADD.size} lines`, x + w - 32, y + 32, 18, C.add, { fam: MONO, w: 400, align: 'right' });
      const lh = px * 1.64, rows = Math.floor((h - 80) / lh), mid = (from + to) / 2;
      const top = clamp(Math.round(mid - rows / 2), 1, Math.max(1, CODE.length - rows + 1));
      const lit = eo(seg(t, t0 + 0.2, t0 + 0.6)), maxc = Math.floor((w - 120) / (px * 0.6));
      for (let i = 0; i < rows && top + i <= CODE.length; i++) {
        const n = top + i, on = n >= from && n <= to, yy = y + 84 + i * lh, line = CODE[n - 1];
        if (on) { cx.fillStyle = `rgba(255,200,61,${0.08 * lit})`; cx.fillRect((x + 2) * S, (yy - lh / 2) * S, (w - 4) * S, lh * S); cx.fillStyle = C.accent; cx.fillRect((x + 2) * S, (yy - lh / 2) * S, 4 * S * lit, lh * S); }
        txt(ADD.has(n) ? '+' : String(n).padStart(2), x + 34, yy, px - 2, ADD.has(n) ? C.add : C.dim, { fam: MONO, w: 400, align: 'left', alpha: on ? 1 : .5 });
        const shown = line.length > maxc ? line.slice(0, maxc - 1) + '…' : line;
        txt(shown, x + 90, yy, px, on ? (line.trim().startsWith('@') ? C.accent : ADD.has(n) ? C.add : C.code) : C.dim,
            { fam: MONO, w: 400, align: 'left', alpha: on ? 1 : lerp(1, .35, lit) });
      }
    });
  }

  // one tool call card: name(input) → result (from a recorded run)
  function toolCall({ x, y, w, name, input, result, k = 1, label = 'TOOL CALL' }) {
    expand(k, x + w / 2, y + 115, () => {
      surface(x, y, w, 230, { step: 2, edge: C.accent });
      txt(label, x + 32, y + 34, 18, C.accent, { fam: MONO, w: 400, align: 'left' });
      txt(`${name}(${JSON.stringify(input)})`.slice(0, 90), x + 32, y + 84, 30, C.ink, { fam: MONO, w: 400, align: 'left' });
      txt('RESULT', x + 32, y + 140, 18, C.dim, { fam: MONO, w: 400, align: 'left' });
      const r = String(result); txt(r.slice(0, 92) + (r.length > 92 ? '…' : ''), x + 32, y + 184, 22, C.code, { fam: MONO, w: 400, align: 'left' });
    });
  }

  // a file / JSON panel (config, payloads); `hot` = regex of lines to light in the accent colour
  function filePanel({ file, text, x, y, w, h, hot = null, k = 1, px = 26 }) {
    expand(k, x + w / 2, y + h / 2, () => {
      surface(x, y, w, h, { step: 1 }); txt(file, x + 32, y + 32, 18, C.dim, { fam: MONO, w: 400, align: 'left' });
      String(text).split('\n').forEach((l, i) => { const yy = y + 86 + i * px * 1.55; if (yy < y + h - 10) txt(l, x + 40, yy, px, hot && hot.test(l) ? C.accent : C.code, { fam: MONO, w: 400, align: 'left' }); });
    });
  }

  return { txt, tw, rr, surface, expand, pop, typed, wrap, terminal, codeView, toolCall, filePanel, colors: C, fonts: { UI, MONO } };
}
