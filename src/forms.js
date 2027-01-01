// The playground's editing rules: names, forms built from SCENES, edits, and saved work. No DOM here, so Node can test it.
import { MAX_SCENES, SCENES } from './script.js';

/** What a person sees for each scene type. A type missing here still works: it shows its own name. */
const NAMES = { title: 'Big words', number: 'Big number', card: 'Turning card', list: 'List', quiz: 'Quiz', chat: 'Chat', photo: 'Photo', clip: 'Video clip', versus: 'This or that', quote: 'Quote', countdown: 'Countdown', timeline: 'Timeline', table: 'Table', post: 'Social post',
  steps: 'How-to steps', bars: 'Bar race', chart: 'Line chart', swap: 'Changing word', terminal: 'Terminal', code: 'Code', end: 'Ending' };

/** Field names in plain words: "type.field" first, then "field", then the field's own name. */
const LABELS = {
  text: 'Text', title: 'Title', sub: 'Small line under it', label: 'Label', name: 'Name', value: 'Number', source: 'Source', from: 'From', to: 'To', say: 'Caption line', sec: 'Seconds',
  shatter: 'Break into pieces at the end', kicker: 'Small line above', tags: 'Tags', items: 'Items', unit: 'Unit', data: 'Numbers', rows: 'Steps', toggle: 'Show a switch', lines: 'Lines', file: 'File name', code: 'Code',
  added: 'New lines', swaps: 'Words', src: 'Photo', start: 'Start at second', sound: 'Play the sound of the clip', frame: 'How it looks', messages: 'Messages', question: 'Question', options: 'Answers', answer: 'Right answer', left: 'Left side', right: 'Right side', points: 'Points', winner: 'Winner', by: 'Who said it',
  handle: 'Handle', events: 'Dates', date: 'Date', columns: 'Columns', column: 'Light up a column', row: 'Light up a row', 'countdown.from': 'Count down from', 'countdown.text': 'Word at the end', 'countdown.title': 'Line above', 'events.text': 'What happens', 'table.rows': 'Rows',
  'post.name': 'Who posts it', 'post.text': 'What the post says', 'post.sub': 'Small line at the bottom', 'post.src': 'Photo',
  'clip.src': 'Clip', 'number.label': 'Words below', 'number.value': 'Number or text', 'bars.items': 'Bars', 'list.items': 'Points', 'terminal.title': 'Window title', 'chat.name': 'Who you talk to', 'code.from': 'Light up from line', 'code.to': 'Light up to line', 'rows.label': 'Step',
};
const HINTS = {
  say: 'Shown word by word at the bottom. A longer line makes a longer scene.', data: 'Put a space or comma between numbers.', added: 'Line numbers to mark as new, such as 2, 3.', lines: 'One per line. Start a line with "$ " to type it out.', code: 'One line of code per line.',
  unit: 'Shown after each number, such as % or km.', source: 'Where the numbers come from. Write "Illustration" if they are made up.', by: 'Only for real quotes.', src: 'Choose a photo, or type an image address.',
  'post.name': 'Only for your own posts or made-up ones. Do not put words in a real person’s mouth.', 'post.src': 'You can leave this empty.', 'post.sub': 'Such as a date. Write likes or views only if they are real.', row: 'With a column too, only that one cell lights up.',
  'clip.src': 'The file stays in this browser. It is not put into the JSON or a share link.', start: 'Skips the beginning. If the clip ends before the scene does, its last picture stays.',
};
/** Fields that get a box of a few lines. */
const LONG = ['say', 'question', 'quote.text', 'messages.text', 'post.text', 'events.text'];
const CHOICES = { card: 'On a card', full: 'Full screen', phone: 'In a phone', me: 'Me', them: 'Them', left: 'Left side', right: 'Right side' };
/** What an unset choice means. */
const UNSET = { winner: 'No winner', frame: 'Automatic', column: 'None', row: 'None' };
const ONE = { tags: 'tag', items: 'item', rows: 'step', swaps: 'word', messages: 'message', options: 'answer', points: 'point', 'bars.items': 'bar', 'list.items': 'point', events: 'date', columns: 'column', 'table.rows': 'row' };

/** Ready scenes for "+ Add scene", in the order the picker shows them. */
const READY = {
  title: { text: 'Say it big', shatter: true }, number: { kicker: 'did you know', value: 100, label: 'Your number' }, card: { title: 'One idea', sub: 'explain it in a line', tags: ['first', 'second'] },
  list: { title: 'Three things', items: ['First', 'Second', 'Third'] }, photo: { src: 'photo.jpg', title: 'Your photo' }, clip: { src: 'clip.mp4', title: 'Your clip', frame: 'full' },
  quiz: { question: 'Your question?', options: ['First', 'Second', 'Third'], answer: 2 }, chat: { name: 'Friend', messages: [{ from: 'them', text: 'Hey!' }, { from: 'me', text: 'Hi, what is up?' }, { from: 'them', text: 'Look at this' }] },
  versus: { title: 'Which one?', left: { name: 'This', points: ['Fast', 'Simple'] }, right: { name: 'That', points: ['Cheap', 'Strong'] }, winner: 'left' }, quote: { text: 'Write your line here.', by: 'You' },
  countdown: { from: 3, text: 'Go!', title: 'Starting in' }, timeline: { title: 'How it went', events: [{ date: 'First', text: 'Where it started' }, { date: 'Then', text: 'What changed' }, { date: 'Now', text: 'Where it is today' }] },
  table: { title: 'Side by side', columns: ['What', 'This', 'That'], rows: [['Price', 'Low', 'High'], ['Speed', 'Fast', 'Slow'], ['Size', 'Small', 'Big']], column: 2 }, post: { name: 'Your name', handle: '@you', text: 'Write your post here.', sub: 'Today' },
  steps: { title: 'How to', rows: [{ label: 'Open it', sub: 'start here' }, { label: 'Turn it on', toggle: true }] },
  bars: { title: 'Compare', items: [{ name: 'A', value: 80 }, { name: 'B', value: 50 }], source: 'Illustration' }, chart: { data: [2, 4, 3, 6, 9], label: 'Going up', source: 'Illustration' },
  swap: { title: 'Change a word', swaps: ['One', 'Two', 'Three'] }, terminal: { title: 'terminal', lines: ['$ echo hello', 'hello'] }, code: { file: 'hello.js', code: ["console.log('hello');"] }, end: { text: 'Follow for more', sub: '@you' },
};

/** What "Start fresh" opens. */
export const FRESH = { look: 'dark', scenes: [{ type: 'title', text: 'Your first line', shatter: true }, { type: 'end', text: 'Follow for more' }] };

const known = type => typeof type === 'string' && Object.hasOwn(SCENES, type);
const capital = s => s[0].toUpperCase() + s.slice(1);
const pickWord = (table, type, key) => (Object.hasOwn(table, `${type}.${key}`) ? table[`${type}.${key}`] : Object.hasOwn(table, key) ? table[key] : undefined);

export const nameOf = type => (Object.hasOwn(NAMES, type) ? NAMES[type] : known(type) ? capital(type) : 'Unknown scene');
/** Every scene type: the picker's order first, then any type that has no ready scene yet. */
export const types = () => [...new Set([...Object.keys(READY), ...Object.keys(SCENES)])].filter(known);

/** One field as the form needs it. `kind`: text, number, figure, yesno, choice, pick, photo, clip, lines, numbers, cells (a table row), list, group, or raw (shown as JSON). */
function field(type, key, [check, want, required = false]) {
  const { kind = 'raw', options, list, min, max, step, item, fields, short } = check;
  return { key, kind, want, required, unset: UNSET[key], ok: v => Boolean(check(v)), label: pickWord(LABELS, type, key) ?? capital(key), long: LONG.includes(key) || LONG.includes(`${type}.${key}`), hint: pickWord(HINTS, type, key), list, min, max, step, short,
    ...(options && { options: options.map(value => ({ value, label: CHOICES[value] ?? capital(String(value)) })), unset: UNSET[key] ?? 'Not set' }),
    ...(kind === 'list' && { one: pickWord(ONE, type, key) ?? 'item', item: field(key, 'item', [item, '', true]) }),
    ...(fields && { fields: Object.entries(fields).map(([k, spec]) => field(key === 'item' ? type : key, k, spec)) }) };
}
const COMMON = [
  field('', 'say', [Object.assign(v => typeof v === 'string', { kind: 'text' }), 'text']),
  { ...field('', 'sec', [Object.assign(v => typeof v === 'number' && v >= 0.5 && v <= 60, { kind: 'number' }), 'between 0.5 and 60']), min: 0.5, max: 60, step: 0.1 },
];
/** The fields of a scene type, then the two every scene has. */
export const formOf = type => (known(type) ? [...Object.entries(SCENES[type]).map(([k, spec]) => field(type, k, spec)), ...COMMON] : []);

/** What an input shows for a value. */
export function toInput(f, v) {
  if (v === undefined || v === null) return '';
  if (f.kind === 'lines') return Array.isArray(v) ? v.join('\n') : String(v);
  if (f.kind === 'numbers') return Array.isArray(v) ? v.join(', ') : String(v);
  if (f.kind === 'cells') return Array.isArray(v) ? v.join(' | ') : String(v);
  if (f.kind === 'raw' || typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
/** The value for what was typed. undefined means: leave the field out. Anything that does not fit is kept as typed, so the check can name it. */
export function fromInput(f, text) {
  if (typeof text === 'boolean') return text || (f.required ? false : undefined);
  if (!text.trim()) return f.required ? '' : undefined;
  if (f.kind === 'number' || f.kind === 'pick') return Number.isFinite(Number(text)) ? Number(text) : text;
  if (f.kind === 'figure') return String(Number(text)) === text.trim() && Number.isFinite(Number(text)) ? Number(text) : text;
  if (f.kind === 'lines') return text.split('\n');
  if (f.kind === 'cells') return text.split(' | ');
  if (f.kind === 'numbers') { const list = text.split(/[\s,;]+/).filter(Boolean).map(Number); return list.every(Number.isFinite) ? list : text; }
  if (f.kind === 'raw') try { return JSON.parse(text); } catch { return text; }
  return text;
}
/** What is wrong with a field, in a few words, or ''. */
export function complaint(f, v) {
  if (v === undefined) return f.required ? 'Fill this in.' : '';
  if (f.ok(v)) return '';
  if (v === '') return 'Fill this in.';
  if (f.kind === 'list' || f.kind === 'group') return '';                    // its own inputs say it
  if (f.kind === 'numbers') return 'Use numbers only, with a space or comma between them.';
  if (f.kind === 'lines') return `Use ${f.min ?? 1} to ${f.max ?? 200} lines.`;
  return f.kind === 'text' || f.kind === 'figure' ? 'Fill this in.' : `This must be ${f.want}.`;
}

/** Put a value into an object, or take the field out. */
export function put(target, key, value) { if (value === undefined) delete target[key]; else target[key] = value; }

/** A first value for a field, good enough to pass its check. */
function starter(f, before) {
  if (f.kind === 'group') return Object.fromEntries(f.fields.filter(x => x.required).map(x => [x.key, starter(x, before?.[x.key])]));
  if (f.kind === 'list') return Array.from({ length: Math.max(1, f.min) }, () => starter(f.item));
  if (f.kind === 'choice') return f.options[(f.options.findIndex(o => o.value === before) + 1) % f.options.length].value;
  if (f.kind === 'number') return Math.min(f.max ?? 50, 50);
  if (f.kind === 'pick') return 1;
  if (f.kind === 'yesno') return false;
  if (f.kind === 'cells') return (before ?? ['', '']).map(() => 'New');
  if (f.kind === 'numbers') return [1, 2, 3];
  if (f.kind === 'lines') return ['New line'];
  if (f.kind === 'photo') return 'photo.jpg';
  if (f.kind === 'clip') return 'clip.mp4';
  return f.label === 'Item' ? 'New line' : `New ${f.label.toLowerCase()}`;
}
/** A list row can be a plain text or an object. Edit it as an object, store it as short as it can be. */
export const widen = (f, v) => (v && typeof v === 'object' ? v : f.short ? { [f.short]: v ?? '' } : {});
export const narrow = (f, v) => (f.short && Object.keys(v).every(k => k === f.short) ? v[f.short] ?? '' : v);

/** The rows of a table when `f` is its columns: [row, row, …]. */
const rowsUnder = (f, owner, form) => form.filter(x => x.item?.kind === 'cells' && x.item.list === f.key && Array.isArray(owner[x.key])).flatMap(x => owner[x.key]).filter(Array.isArray);
export function addItem(f, owner, form = []) {
  const list = Array.isArray(owner[f.key]) ? owner[f.key] : [];
  if (list.length >= f.max) return;
  list.push(f.item.kind === 'text' ? `New ${f.one}` : starter(f.item, list.at(-1)));
  owner[f.key] = list;
  for (const r of rowsUnder(f, owner, form)) r.push('');
}
/** Take an entry out. An answer that points into the list keeps pointing at the same entry. */
export function removeItem(f, owner, i, form = []) {
  const list = owner[f.key];
  if (f.required && list.length <= f.min) return;
  list.splice(i, 1);
  for (const r of rowsUnder(f, owner, form)) r.splice(i, 1);
  if (list.length < f.min) delete owner[f.key];
  for (const p of form) {
    if (p.kind !== 'pick' || p.list !== f.key) continue;
    if (!p.required && owner[p.key] === i + 1) delete owner[p.key];
    else if (owner[p.key] > 1 && owner[p.key] > i) owner[p.key]--;
  }
}

/** A ready scene of this type. A type with nothing ready gets one made from its required fields. */
export function readyScene(type, made = !Object.hasOwn(READY, type)) {
  return { type, ...(made ? Object.fromEntries(formOf(type).filter(f => f.required).map(f => [f.key, starter(f)])) : structuredClone(READY[type])) };
}

/** The words that tell one scene from another. */
export function summary(s) {
  const first = v => (Array.isArray(v) ? v.find(x => typeof x === 'string' && x.trim()) : v);
  const list = { number: [s.value, s.label], versus: [s.title ?? [s.left?.name, s.right?.name].filter(Boolean).join(' or ')], terminal: [first(s.lines)], chat: [s.name, s.messages?.[0]?.text], post: [s.name, s.text], clip: [s.title || s.src], photo: [s.title || (String(s.src).startsWith('data:') ? 'A photo' : s.src)] }[s.type]
    ?? [formOf(s.type).filter(f => f.required).map(f => first(s[f.key])).find(v => typeof v === 'string' && v.trim()) ?? s.say];
  return list.filter(v => ['string', 'number'].includes(typeof v) && v !== '').join(['chat', 'post'].includes(s.type) ? ': ' : ' ').slice(0, 120);
}

/** Put a scene in, before the closing one unless it is a closing one. Returns where it went. */
export function addScene(doc, scene) {
  const at = scene.type !== 'end' && doc.scenes.at(-1)?.type === 'end' ? doc.scenes.length - 1 : doc.scenes.length;
  doc.scenes.splice(at, 0, scene);
  return at;
}
/** Move a scene by one. Returns where it is now. */
export function moveScene(doc, i, by) {
  const to = i + by;
  if (to < 0 || to >= doc.scenes.length) return i;
  doc.scenes.splice(to, 0, ...doc.scenes.splice(i, 1));
  return to;
}

/** Read a script. AI replies often come wrapped in a ```json fence. */
export const parse = text => JSON.parse(text.replace(/^\s*```\w*\s*\n/, '').replace(/\n\s*```\s*$/, ''));
/** Whether a value holds lists inside lists further down than any script needs. */
const tooDeep = (v, left = 12) => Boolean(v && typeof v === 'object') && (!left || Object.values(v).some(x => tooDeep(x, left - 1)));
/** Read a script, or throw a sentence that says where it breaks and what to do. */
export function readScript(text) {
  if (!text.trim()) throw new Error('There is no script yet. Paste one in the JSON tab, or press Templates.');
  let doc;
  try { doc = parse(text); } catch (e) {
    const at = e.message.match(/line (\d+)/)?.[1] ?? (/position (\d+)/.test(e.message) ? text.slice(0, Number(e.message.match(/position (\d+)/)[1])).split('\n').length : 0);
    throw new Error(`The JSON has a mistake${at ? ` near line ${at}` : ''}. Look for a missing comma, quote or bracket${at ? ' there' : ''}, or copy the AI’s whole reply again.`);
  }
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.scenes)) throw new Error('This is JSON, but not a script: it needs a list called "scenes". Press Templates to see one that works.');
  if (doc.scenes.length > MAX_SCENES) throw new Error(`There are ${doc.scenes.length} scenes. A video has room for ${MAX_SCENES}, so remove some in the JSON tab.`);
  if (tooDeep(doc)) throw new Error('This script has too many lists inside lists. Press Templates to see one that works.');
  return doc;
}
/** One scene per line, like the examples. */
export const pretty = ({ scenes, ...head }) => `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},\n`).join('')}  "scenes": [\n${scenes.map(s => '    ' + JSON.stringify(s)).join(',\n')}\n  ]\n}\n`;

/** The file names these scripts use, or null when one cannot be read. */
export function filesIn(...texts) {
  try { return new Set(texts.flatMap(text => parse(text).scenes.flatMap(s => [s?.src, s?.voice]).filter(Boolean))); } catch { return null; }
}

/**
 * Saved work, in this browser only. `now` is what is open, `before` is the video it replaced.
 * Photos have a key each: when the storage is full the words are still saved, and the photos that did not fit are named.
 */
export function createStore(storage, prefix = 'kwikwise-kit:') {
  const photoKey = name => `${prefix}photo:${name}`;
  const get = key => { try { return storage.getItem(key); } catch { return null; } };
  const set = (key, value) => { try { storage.setItem(key, value); return true; } catch { return false; } };
  const drop = key => { try { storage.removeItem(key); } catch { /* nothing to remove */ } };
  const photoNames = () => { try { return Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(k => k?.startsWith(photoKey(''))).map(k => k.slice(photoKey('').length)); } catch { return []; } };
  const script = key => { try { const v = JSON.parse(get(prefix + key)); return typeof v?.text === 'string' ? v : null; } catch { return null; } };
  const uses = text => { try { return parse(text).scenes.map(s => s?.src); } catch { return null; } };      // null: cannot tell
  return {
    /** { now, before, photos }; now and before are { text, edited } or null. */
    load: () => ({ now: script('now'), before: script('before'), photos: new Map(photoNames().map(n => [n, get(photoKey(n))])) }),
    /** Returns { saved, lost }: whether the words were saved, and the names of photos that were not. */
    save({ now, before = null }, photos) {
      const open = now && uses(now.text), old = before && uses(before.text);
      const wanted = name => [[now, open], [before, old]].some(([v, list]) => v && (!list || list.includes(name)));
      for (const name of photoNames()) if (!wanted(name) || !photos.has(name)) drop(photoKey(name));
      const write = () => set(`${prefix}now`, JSON.stringify(now)) && (before ? set(`${prefix}before`, JSON.stringify(before)) : (drop(`${prefix}before`), true));
      let saved = write();
      for (const name of saved ? [] : photoNames()) { drop(photoKey(name)); saved = write(); if (saved) break; }        // words come first
      const lost = [];
      const order = [...photos].filter(([name]) => wanted(name)).sort(([a], [b]) => Number(Boolean(open?.includes(b))) - Number(Boolean(open?.includes(a))));
      for (const [name, url] of order) {
        if (get(photoKey(name)) === url) continue;
        if (!set(photoKey(name), url)) { drop(photoKey(name)); if (!open || open.includes(name)) lost.push(name); }
      }
      return { saved, lost };
    },
  };
}
