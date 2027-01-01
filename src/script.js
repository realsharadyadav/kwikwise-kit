// The script format: validation and timing. No DOM here, so it runs in Node and in the browser.

import { placeWords } from './speech.js';

export const W = 1080, H = 1920, FPS = 30, MAX_SECONDS = 180, MAX_SCENES = 360, MAX_LETTERS = 5000;
/** The shapes a video can have: [width, height]. */
export const SIZES = { '9:16': [W, H], '1:1': [1080, 1080], '16:9': [1920, 1080] };
export const sizeOf = doc => (Object.hasOwn(SIZES, doc?.size ?? '') ? SIZES[doc.size] : SIZES['9:16']);

// Every check also says what kind of value it wants, so the playground can build a form from SCENES.
const is = (kind, check, more) => Object.assign(check, { kind, ...more });
const isText = is('text', v => typeof v === 'string' && v.trim() !== '');
const isNum = is('number', v => typeof v === 'number' && Number.isFinite(v));
const isLine = is('text', v => typeof v === 'string');                      // may be empty
const isBool = is('yesno', v => typeof v === 'boolean');
const oneOf = (...options) => is('choice', v => options.includes(v), { options });
const listOf = (item, min, max, kind = 'list') => is(kind, v => Array.isArray(v) && v.length >= min && v.length <= max && v.every(x => item(x)), { item, min, max });
const isPhoto = is('photo', v => isText(v));
const isClip = is('clip', v => isText(v));
const isStart = is('number', v => isNum(v) && v >= 0, { min: 0, step: 0.1 });
const isFigure = is('figure', v => isText(v) || isNum(v));                  // 1200 or "1,200+"
const isCode = is('lines', v => isText(v) || listOf(isLine, 1, 200)(v));
const isPick = list => is('pick', v => Number.isInteger(v) && v >= 1, { list });   // the number of an entry in another field

const TEXT = [isText, 'text', true], TEXT_ = [isText, 'text'];
const row = is('group', v => isText(v) || (v && isText(v.label)), { fields: { label: TEXT, sub: TEXT_, toggle: [isBool, 'true or false'] }, short: 'label' });
const message = is('group', v => v && ['me', 'them'].includes(v.from) && isText(v.text), { fields: { from: [oneOf('me', 'them'), '"me" or "them"', true], text: TEXT } });
const side = is('group', v => v && isText(v.name) && (v.points === undefined || listOf(isText, 1, 4)(v.points)), { fields: { name: TEXT, points: [listOf(isText, 1, 4), 'a list of 1-4 short texts'] } });
const event = is('group', v => v && isText(v.date) && isText(v.text), { fields: { date: TEXT, text: TEXT } });
const cells = is('cells', v => Array.isArray(v) && v.length >= 2 && v.length <= 3 && v.every(x => isLine(x) || isNum(x)), { list: 'columns' });      // one row of a table
const bar = is('group', v => v && isText(v.name) && isNum(v.value) && v.value >= 0, { fields: { name: TEXT, value: [is('number', v => isNum(v) && v >= 0), 'a number, 0 or more', true] } });

/** Scene types: field → [check, what it should be, required]. */
export const SCENES = {
  title: { text: TEXT, sub: TEXT_, shatter: [isBool, 'true or false'] },
  number: { value: [isFigure, 'a number or text like "1,200+"', true], label: TEXT, kicker: TEXT_ },
  card: { title: TEXT, sub: TEXT_, tags: [listOf(isText, 1, 4), 'a list of 1-4 texts'] },
  bars: { title: TEXT, items: [listOf(bar, 2, 5), 'a list of 2-5 {name, value}', true], unit: [isLine, 'text'], source: TEXT_ },
  chart: { data: [listOf(isNum, 2, 400, 'numbers'), 'a list of at least 2 numbers', true], label: TEXT, source: TEXT_ },
  list: { title: TEXT, items: [listOf(isText, 1, 5), 'a list of 1-5 texts', true] },
  steps: { title: TEXT, rows: [listOf(row, 1, 5), 'a list of 1-5 texts or {label, sub, toggle}', true] },
  terminal: { lines: [listOf(isLine, 1, 9, 'lines'), 'a list of 1-9 lines; start a typed one with "$ "', true], title: TEXT_ },
  code: { file: TEXT, code: [isCode, 'text or a list of lines', true],
    from: [isNum, 'a line number'], to: [isNum, 'a line number'], added: [listOf(isNum, 0, 200, 'numbers'), 'a list of line numbers'] },
  swap: { title: TEXT, swaps: [listOf(isText, 2, 4), 'a list of 2-4 words', true] },
  photo: { src: [isPhoto, 'an image file name or URL', true], title: TEXT_, sub: TEXT_,
    frame: [oneOf('card', 'full', 'phone'), '"card", "full" or "phone"'] },
  clip: { src: [isClip, 'a video file name or URL', true], title: TEXT_, sub: TEXT_,
    frame: [oneOf('card', 'full', 'phone'), '"card", "full" or "phone"'], start: [isStart, 'a number of seconds, 0 or more'], sound: [isBool, 'true or false'] },
  chat: { name: TEXT, messages: [listOf(message, 1, 6), 'a list of 1-6 {from: "me" or "them", text}', true] },
  quiz: { question: TEXT, options: [listOf(isText, 2, 4), 'a list of 2-4 texts', true], answer: [isPick('options'), 'the number of the right option, starting at 1', true] },
  versus: { title: TEXT_, left: [side, '{name, points: 1-4 short texts}', true], right: [side, '{name, points: 1-4 short texts}', true], winner: [oneOf('left', 'right'), '"left" or "right"'] },
  quote: { text: TEXT, by: TEXT_ },
  countdown: { from: [is('number', v => Number.isInteger(v) && v >= 3 && v <= 10, { min: 3, max: 10, step: 1 }), 'a whole number from 3 to 10', true], text: TEXT, title: TEXT_ },
  timeline: { title: TEXT, events: [listOf(event, 2, 5), 'a list of 2-5 {date, text}', true] },
  table: { title: TEXT, columns: [listOf(isText, 2, 3), 'a list of 2-3 texts', true], rows: [listOf(cells, 2, 5), 'a list of 2-5 rows, each a list with one text per column', true],
    column: [isPick('columns'), 'the number of a column, starting at 1'], row: [isPick('rows'), 'the number of a row, starting at 1'] },
  post: { name: TEXT, handle: TEXT_, text: TEXT, src: [isPhoto, 'an image file name or URL'], sub: TEXT_ },
  end: { text: TEXT, sub: TEXT_ },
};

/** Whether a scene shows a photo from its `src`. */
export const showsPhoto = s => s?.type === 'photo' || (s?.type === 'post' && s.src !== undefined);

/** Stretches of talking in a take: [[from, to], …], one after the other. */
const isSpeech = v => Array.isArray(v) && v.length <= 200 && v.every((p, i) => Array.isArray(p) && p.length === 2 && p.every(isNum) && p[0] >= (v[i - 1]?.[1] ?? 0) && p[1] > p[0]);

/** The longest text in a value. `deep` ends the walk: no field of the format goes further down. */
const letters = (v, deep = 4) => (typeof v === 'string' ? v.length : v && typeof v === 'object' && deep ? Object.values(v).reduce((n, x) => Math.max(n, letters(x, deep - 1)), 0) : 0);

/** Every problem in a script, as plain sentences. An empty list means it will render. */
export function problems(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['The script must be a JSON object with a "scenes" list.'];
  const out = [];
  if (doc.look !== undefined && !['dark', 'cream', 'light'].includes(doc.look)) out.push('look must be "dark", "cream" or "light".');
  if (doc.size !== undefined && !Object.hasOwn(SIZES, doc.size)) out.push('size must be "9:16", "1:1" or "16:9".');
  if (doc.accent !== undefined && !/^#[0-9a-f]{6}$/i.test(doc.accent)) out.push('accent must be a colour like "#F97316".');
  if (doc.handle !== undefined && !isText(doc.handle)) out.push('handle must be text.');
  else if (letters(doc.handle) > MAX_LETTERS) out.push(`handle is too long. Keep it under ${MAX_LETTERS} letters.`);
  if (!Array.isArray(doc.scenes) || !doc.scenes.length) return [...out, 'Add at least one scene to "scenes".'];
  if (doc.scenes.length > MAX_SCENES) return [...out, `There are ${doc.scenes.length} scenes. A video has room for ${MAX_SCENES}, so remove some.`];
  doc.scenes.forEach((s, i) => {
    const at = `Scene ${i + 1}`;
    if (!s || typeof s !== 'object') return out.push(`${at} must be an object.`);
    const spec = Object.hasOwn(SCENES, s.type) ? SCENES[s.type] : null;
    if (!spec) return out.push(`${at}: type must be one of ${Object.keys(SCENES).join(', ')}.`);
    for (const [k, [ok, want, required]] of Object.entries(spec)) {
      if (s[k] === undefined) { if (required) out.push(`${at} (${s.type}) needs "${k}": ${want}.`); }
      else if (!ok(s[k])) out.push(`${at} (${s.type}): "${k}" ${s[k] === '' ? `is empty. It must be ${want}` : `must be ${want}`}.`);
    }
    for (const k of [...Object.keys(spec), 'say']) if (k !== 'src' && letters(s[k]) > MAX_LETTERS) out.push(`${at} (${s.type}): "${k}" is too long. Keep each text under ${MAX_LETTERS} letters.`);
    if (s.say !== undefined && typeof s.say !== 'string') out.push(`${at}: "say" must be text.`);
    if (s.sec !== undefined && !(isNum(s.sec) && s.sec >= 0.5 && s.sec <= 60)) out.push(`${at}: "sec" must be between 0.5 and 60.`);
    if (s.voice !== undefined && !isText(s.voice)) out.push(`${at}: "voice" must be the name of a sound file.`);
    if (s.speech !== undefined && !isSpeech(s.speech)) out.push(`${at}: "speech" must be a list of [from, to] in seconds, one after the other.`);
    if (s.type === 'quiz' && Array.isArray(s.options) && s.answer > s.options.length) out.push(`${at} (quiz): "answer" is ${s.answer}, but there are only ${s.options.length} options.`);
    if (s.type === 'table' && Array.isArray(s.columns) && Array.isArray(s.rows)) {
      s.rows.forEach((r, n) => { if (Array.isArray(r) && r.length !== s.columns.length) out.push(`${at} (table): row ${n + 1} has ${r.length} texts, but there are ${s.columns.length} columns.`); });
      for (const [k, list] of [['column', s.columns], ['row', s.rows]]) if (s[k] > list.length) out.push(`${at} (table): "${k}" is ${s[k]}, but there are only ${list.length} ${k}s.`);
    }
    if (s.type === 'code' && isNum(s.from) && isNum(s.to) && s.from > s.to) out.push(`${at} (code): "from" must not be after "to".`);
  });
  if (!out.length && timeline(doc).dur > MAX_SECONDS) out.push(`The video is longer than ${MAX_SECONDS} seconds. Make some scenes shorter, or delete some.`);
  return out;
}

/** Seconds a scene needs to be read, when it has no "sec". */
const needs = s => ({ photo: 3, clip: 4, versus: 4, quiz: 5.5, chat: 1.2 + 1.1 * (s.messages?.length || 0), quote: 1.6 + 0.3 * String(s.text).split(/\s+/).length,
  countdown: 1.4 + 0.8 * s.from, timeline: 1.4 + 0.8 * (s.events?.length || 0), table: 2 + 0.6 * (s.rows?.length || 0), post: Math.min(12, 2.2 + 0.25 * String(s.text).split(/\s+/).length) }[s.type] || 2.4);

/** The second of a clip to show `local` seconds into its scene. After its end, the last frame stays. */
export const clipTime = (s, local, length) => Math.max(0, Math.min((s.start || 0) + Math.max(0, local), length - 0.001));

/** Scenes with t0, len and timed caption words. Without "sec", a scene lasts as long as its line takes to say. With "speech" the words follow the take. */
export function timeline(doc) {
  let t0 = 0;
  const scenes = doc.scenes.map(s => {
    const said = (s.say || '').split(/\s+/).filter(Boolean);
    const weight = said.map(w => 2 + w.length), total = weight.reduce((a, b) => a + b, 0);
    const len = s.sec ?? Math.max(needs(s), total * 0.062 + 0.7);
    let at = 0.12;
    const words = s.speech?.length ? placeWords(said, s.speech) : said.map((w, i) => { const d = weight[i] / total * (len - 0.5), word = { w, t0: at, t1: at + d }; at += d; return word; });
    const scene = { ...s, t0, len, words };
    t0 += len;
    return scene;
  });
  return { scenes, dur: t0 };
}
