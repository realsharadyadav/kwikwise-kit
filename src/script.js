// The script format: validation and timing. No DOM here, so it runs in Node and in the browser.

export const W = 1080, H = 1920, FPS = 30, MAX_SECONDS = 180;

const isText = v => typeof v === 'string' && v.trim() !== '';
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const listOf = (check, min, max) => v => Array.isArray(v) && v.length >= min && v.length <= max && v.every(check);

const row = v => isText(v) || (v && isText(v.label));
const bar = v => v && isText(v.name) && isNum(v.value) && v.value >= 0;

/** Scene types: field → [check, what it should be, required]. */
export const SCENES = {
  title: { text: [isText, 'text', true], sub: [isText, 'text'], shatter: [v => typeof v === 'boolean', 'true or false'] },
  number: { value: [v => isText(v) || isNum(v), 'a number or text like "1,200+"', true], label: [isText, 'text', true], kicker: [isText, 'text'] },
  card: { title: [isText, 'text', true], sub: [isText, 'text'], tags: [listOf(isText, 1, 4), 'a list of 1-4 texts'] },
  bars: { title: [isText, 'text', true], items: [listOf(bar, 2, 5), 'a list of 2-5 {name, value}', true], unit: [v => typeof v === 'string', 'text'], source: [isText, 'text'] },
  chart: { data: [listOf(isNum, 2, 400), 'a list of at least 2 numbers', true], label: [isText, 'text', true], source: [isText, 'text'] },
  list: { title: [isText, 'text', true], items: [listOf(isText, 1, 5), 'a list of 1-5 texts', true] },
  steps: { title: [isText, 'text', true], rows: [listOf(row, 1, 5), 'a list of 1-5 texts or {label, sub, toggle}', true] },
  terminal: { lines: [listOf(v => typeof v === 'string', 1, 9), 'a list of 1-9 lines; start a typed one with "$ "', true], title: [isText, 'text'] },
  code: { file: [isText, 'text', true], code: [v => isText(v) || listOf(l => typeof l === 'string', 1, 200)(v), 'text or a list of lines', true],
    from: [isNum, 'a line number'], to: [isNum, 'a line number'], added: [listOf(isNum, 0, 200), 'a list of line numbers'] },
  swap: { title: [isText, 'text', true], swaps: [listOf(isText, 2, 4), 'a list of 2-4 words', true] },
  end: { text: [isText, 'text', true], sub: [isText, 'text'] },
};

/** Every problem in a script, as plain sentences. An empty list means it will render. */
export function problems(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['The script must be a JSON object with a "scenes" list.'];
  const out = [];
  if (doc.look !== undefined && !['dark', 'cream', 'light'].includes(doc.look)) out.push('look must be "dark", "cream" or "light".');
  if (doc.accent !== undefined && !/^#[0-9a-f]{6}$/i.test(doc.accent)) out.push('accent must be a colour like "#F97316".');
  if (doc.handle !== undefined && !isText(doc.handle)) out.push('handle must be text.');
  if (!Array.isArray(doc.scenes) || !doc.scenes.length) return [...out, 'Add at least one scene to "scenes".'];
  doc.scenes.forEach((s, i) => {
    const at = `Scene ${i + 1}`;
    if (!s || typeof s !== 'object') return out.push(`${at} must be an object.`);
    const spec = Object.hasOwn(SCENES, s.type) ? SCENES[s.type] : null;
    if (!spec) return out.push(`${at}: type must be one of ${Object.keys(SCENES).join(', ')}.`);
    for (const [k, [ok, want, required]] of Object.entries(spec)) {
      if (s[k] === undefined) { if (required) out.push(`${at} (${s.type}) needs "${k}": ${want}.`); }
      else if (!ok(s[k])) out.push(`${at} (${s.type}): "${k}" must be ${want}.`);
    }
    if (s.say !== undefined && typeof s.say !== 'string') out.push(`${at}: "say" must be text.`);
    if (s.sec !== undefined && !(isNum(s.sec) && s.sec >= 0.5 && s.sec <= 60)) out.push(`${at}: "sec" must be between 0.5 and 60.`);
    if (s.type === 'code' && isNum(s.from) && isNum(s.to) && s.from > s.to) out.push(`${at} (code): "from" must not be after "to".`);
  });
  if (!out.length && timeline(doc).dur > MAX_SECONDS) out.push(`The video is longer than ${MAX_SECONDS} seconds.`);
  return out;
}

/** Scenes with t0, len and timed caption words. Without "sec", a scene lasts as long as its line takes to say. */
export function timeline(doc) {
  let t0 = 0;
  const scenes = doc.scenes.map(s => {
    const said = (s.say || '').split(/\s+/).filter(Boolean);
    const weight = said.map(w => 2 + w.length), total = weight.reduce((a, b) => a + b, 0);
    const len = s.sec ?? Math.max(2.4, total * 0.062 + 0.7);
    let at = 0.12;
    const words = said.map((w, i) => { const d = weight[i] / total * (len - 0.5), word = { w, t0: at, t1: at + d }; at += d; return word; });
    const scene = { ...s, t0, len, words };
    t0 += len;
    return scene;
  });
  return { scenes, dur: t0 };
}
