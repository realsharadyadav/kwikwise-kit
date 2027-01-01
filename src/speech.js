// Voice timing: where someone is talking in a take, which word falls where, and how loud music may be under it. Plain arithmetic, no DOM.

const round = v => Math.round(v * 100) / 100;
/** Quiet left after a take before the next scene, in seconds. */
export const BREATH = 0.35;

/** The stretches with talking in a recording: [[from, to], …] in seconds. Empty when there is none. */
export function findSpeech(samples, rate) {
  const step = Math.max(1, Math.round(rate * 0.02)), level = [];
  for (let i = 0; i + step <= samples.length; i += step) { let sum = 0; for (let j = i; j < i + step; j++) sum += samples[j] * samples[j]; level.push(Math.sqrt(sum / step)); }
  const sorted = level.toSorted((a, b) => a - b), at = q => sorted[Math.floor((sorted.length - 1) * q)] ?? 0;
  const room = at(0.1), loud = at(0.98);
  if (loud < 0.006) return [];
  const line = Math.min(Math.max(room * 2.5, loud * 0.08, 0.003), loud * 0.35), out = [];
  level.forEach((v, i) => {
    if (v < line) return;
    const from = i * 0.02, to = from + 0.02, last = out.at(-1);
    if (last && from - last[1] < 0.2) last[1] = to; else out.push([from, to]);           // a shorter gap is inside a word or between two
  });
  return out.filter(([a, b]) => b - a >= 0.08);
}

/** A recording cut to its talking: { samples, speech, sec }, or null when nobody spoke. Quiet recordings are made louder. */
export function cutTake(all, rate) {
  const found = findSpeech(all, rate);
  if (!found.length) return null;
  const from = Math.max(0, found[0][0] - 0.12), to = Math.min(all.length / rate, found.at(-1)[1] + 0.25);
  const samples = all.slice(Math.round(from * rate), Math.round(to * rate)), edge = Math.min(Math.round(rate * 0.01), samples.length >> 1);
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const gain = Math.min(4, 0.8 / peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain * Math.min(1, (i + 1) / edge, (samples.length - i) / edge);      // soft ends do not click
  return { samples, speech: found.map(([a, b]) => [round(a - from), round(b - from)]), sec: Math.min(60, Math.max(0.5, Math.ceil((samples.length / rate + BREATH) * 100) / 100)) };
}

/** Mono 16-bit WAV bytes: every browser and ffmpeg read it, and it starts exactly where it says. */
export function toWav(samples, rate) {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2)), text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return out.buffer;
}

/**
 * An estimate of when each word is said. Longer words get more time, and pauses in the take are matched with places between words,
 * best of all after a comma or full stop. Returns [{ w, t0, t1 }].
 */
export function placeWords(words, speech) {
  if (!words.length || !speech.length) return [];
  const parts = speech.map(p => [...p]);
  while (parts.length > words.length) {                                   // more stretches than words: close the smallest pauses
    let k = 1;
    for (let i = 2; i < parts.length; i++) if (parts[i][0] - parts[i - 1][1] < parts[k][0] - parts[k - 1][1]) k = i;
    parts.splice(k - 1, 2, [parts[k - 1][0], parts[k][1]]);
  }
  const weight = words.map(w => 2 + w.length), sum = [0];
  for (const v of weight) sum.push(sum.at(-1) + v);
  const long = parts.map(([a, b]) => Math.max(0.01, b - a)), pace = long.reduce((a, b) => a + b, 0) / sum.at(-1), N = words.length, P = parts.length;
  // best[p][n]: the cheapest way to say the first n words in the first p stretches
  const best = Array.from({ length: P + 1 }, () => Array(N + 1).fill(Infinity)), cut = Array.from({ length: P + 1 }, () => Array(N + 1).fill(0));
  best[0][0] = 0;
  for (let p = 1; p <= P; p++) for (let n = p; n <= N - (P - p); n++) for (let m = p - 1; m < n; m++) {
    const off = (sum[n] - sum[m]) * pace - long[p - 1], cost = best[p - 1][m] + off * off / long[p - 1] + (n < N && !/[.,!?;:…\u2013\u2014-]["')\]”’]*$/.test(words[n - 1]) ? 0.12 : 0);
    if (cost < best[p][n]) { best[p][n] = cost; cut[p][n] = m; }
  }
  const out = [];
  for (let p = P, n = N; p > 0; p--) {
    const m = cut[p][n], [a, b] = parts[p - 1], k = (b - a) / (sum[n] - sum[m]);
    out.unshift(...words.slice(m, n).map((w, i) => ({ w, t0: a + (sum[m + i] - sum[m]) * k, t1: a + (sum[m + i + 1] - sum[m]) * k })));
    n = m;
  }
  return out;
}

/** When a voice is heard in the whole video: [[from, to], …]. */
export const voiceSpans = scenes => scenes.filter(s => s.voice).map(s => [s.t0, s.t0 + Math.min(s.len, s.speech?.at(-1)?.[1] ?? s.len)]);
const UNDER = 0.22, DOWN = 0.2, UP = 0.4;                                // music: how loud under a voice, seconds to get down, seconds to come back
/** How loud added music is at second t, 0.22 to 1. */
export const musicLevel = (spans, t) => 1 - (1 - UNDER) * Math.max(0, ...spans.map(([a, b]) => Math.min(1, (t - a + DOWN) / DOWN, (b + UP - t) / UP)));
/** max(…) of many, in pairs: ffmpeg refuses deep nesting. */
const most = list => (list.length < 2 ? list[0] : `max(${most(list.slice(0, list.length >> 1))},${most(list.slice(list.length >> 1))})`);
/** The same curve as an ffmpeg volume expression. */
export const musicFilter = spans => `volume='1-${round(1 - UNDER)}*${most(spans.map(([a, b]) => `clip(min((t-${(a - DOWN).toFixed(3)})/${DOWN},(${(b + UP).toFixed(3)}-t)/${UP}),0,1)`))}':eval=frame`;

/** Scene lengths that add up to `total`, in proportion. `fixed` ones keep their length, and none leaves 0.5 to 60 seconds. Null when that cannot be done. */
export function fitLengths(lengths, total, fixed = []) {
  const held = lengths.map((v, i) => (fixed[i] ? v : null));
  for (;;) {
    const free = lengths.flatMap((v, i) => (held[i] === null ? [i] : [])), rest = total - held.reduce((a, b) => a + (b ?? 0), 0);
    if (!free.length) return Math.abs(rest) < 0.02 ? held.map(round) : null;
    const k = rest / free.reduce((n, i) => n + lengths[i], 0), low = free.filter(i => lengths[i] * k < 0.5), high = free.filter(i => lengths[i] * k > 60);
    if (!low.length && !high.length) {
      const out = lengths.map((v, i) => round(held[i] ?? v * k)), most = free.reduce((a, b) => (out[b] > out[a] ? b : a));
      out[most] = round(out[most] + total - out.reduce((a, b) => a + b, 0));                                  // what rounding lost
      return out;
    }
    if (rest < 0.5 * free.length || rest > 60 * free.length) return null;
    const over = high.reduce((n, i) => n + lengths[i] * k - 60, 0), under = low.reduce((n, i) => n + 0.5 - lengths[i] * k, 0);
    if (over >= under) for (const i of high) held[i] = 60; else for (const i of low) held[i] = 0.5;
  }
}
