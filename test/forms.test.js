import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { SCENES, problems } from '../src/script.js';
import { addItem, addScene, complaint, createStore, filesIn, formOf, fromInput, moveScene, nameOf, narrow, parse, pretty, put, readScript, readyScene, removeItem, summary, toInput, types, widen } from '../src/forms.js';

const dir = new URL('../examples/', import.meta.url);
const examples = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir))));
const find = (type, key) => formOf(type).find(f => f.key === key);

test('every scene type has a plain name, a form and a ready scene that renders', () => {
  assert.deepEqual(types().toSorted(), Object.keys(SCENES).toSorted());
  for (const type of types()) {
    assert.notEqual(nameOf(type), 'Unknown scene');
    const all = (fs) => fs.flatMap(f => [f, ...all(f.fields ?? []), ...(f.item ? all([f.item]) : [])]);
    for (const f of all(formOf(type))) { assert.notEqual(f.kind, 'raw', `${type}.${f.key}`); assert.ok(f.label); }
    assert.deepEqual(formOf(type).slice(-2).map(f => f.key), ['say', 'sec']);
    assert.deepEqual(problems({ scenes: [readyScene(type)] }), []);
    assert.deepEqual(problems({ scenes: [readyScene(type, true)] }), [], `${type} made from its fields`);
    assert.ok(summary(readyScene(type)), type);
  }
});

test('a new scene type gets a form without extra work', () => {
  SCENES.later = { word: [v => typeof v === 'string', 'text', true] };
  try {
    assert.equal(nameOf('later'), 'Later');
    assert.ok(types().includes('later'));
    assert.deepEqual(formOf('later').map(f => [f.key, f.kind, f.label]), [['word', 'raw', 'Word'], ['say', 'text', 'Caption line'], ['sec', 'number', 'Seconds']]);
  } finally { delete SCENES.later; }
});

test('opening and closing a form changes nothing in the examples', () => {
  const same = (f, v, owner) => {
    if (v === undefined) return;
    if (f.kind === 'list') v.forEach(x => same(f.item, x));
    else if (f.kind === 'group') { const o = widen(f, v); f.fields.forEach(x => same(x, o[x.key])); assert.deepEqual(narrow(f, { ...o }), v); }
    else if (f.kind === 'yesno') assert.equal(fromInput(f, v), v || undefined);
    else if (!(f.key === 'code' && typeof v === 'string')) assert.deepEqual(fromInput(f, toInput(f, v)), v, `${owner?.type}.${f.key}`);
    assert.equal(complaint(f, v), '');
  };
  for (const doc of examples) {
    for (const s of doc.scenes) formOf(s.type).forEach(f => same(f, s[f.key], s));
    assert.deepEqual(parse(pretty(doc)), doc);
  }
});

test('typed text becomes the right value', () => {
  assert.equal(fromInput(find('title', 'sub'), '  '), undefined);
  assert.equal(fromInput(find('title', 'text'), ''), '');
  assert.equal(fromInput(find('number', 'value'), '1200'), 1200);
  assert.equal(fromInput(find('number', 'value'), '1,200+'), '1,200+');
  assert.equal(fromInput(find('number', 'value'), '007'), '007');
  assert.deepEqual(fromInput(find('chart', 'data'), '1, 2.5 -3'), [1, 2.5, -3]);
  assert.equal(fromInput(find('chart', 'data'), '1, two'), '1, two');
  assert.match(complaint(find('chart', 'data'), '1, two'), /numbers only/);
  assert.deepEqual(fromInput(find('terminal', 'lines'), '$ ls\n\na'), ['$ ls', '', 'a']);
  assert.match(complaint(find('terminal', 'lines'), Array(10).fill('a')), /1 to 9/);
  assert.match(complaint(find('title', 'text'), ''), /Fill/);
  assert.match(complaint(find('title', 'sec'), 90), /0.5 and 60/);
  assert.match(problems({ scenes: [{ type: 'title', text: '' }] })[0], /"text" is empty/);
  const s = { a: 1 }; put(s, 'a', undefined); assert.deepEqual(s, {});
});

test('lists grow and shrink inside their limits', () => {
  const quiz = readyScene('quiz'), options = find('quiz', 'options');
  quiz.answer = 3;
  removeItem(options, quiz, 0, formOf('quiz'));
  assert.deepEqual([quiz.options, quiz.answer], [['Second', 'Third'], 2]);
  removeItem(options, quiz, 0, formOf('quiz'));
  assert.equal(quiz.options.length, 2, 'two answers is the least');
  for (let i = 0; i < 9; i++) addItem(options, quiz);
  assert.equal(quiz.options.length, 4);
  assert.deepEqual(problems({ scenes: [quiz] }), []);

  const chat = readyScene('chat');
  addItem(find('chat', 'messages'), chat);
  assert.equal(chat.messages.at(-1).from, 'me', 'the other person answers');
  const card = { type: 'card', title: 'x' }, tags = find('card', 'tags');
  addItem(tags, card); assert.equal(card.tags.length, 1);
  removeItem(tags, card, 0); assert.equal('tags' in card, false, 'an empty optional list goes away');
});

test('scenes go in before the closing one, and move by one', () => {
  const doc = { scenes: [{ type: 'title' }, { type: 'end' }] };
  assert.equal(addScene(doc, { type: 'quiz' }), 1);
  assert.equal(addScene(doc, { type: 'end', n: 2 }), 3);
  assert.equal(moveScene(doc, 1, -1), 0);
  assert.equal(moveScene(doc, 0, -1), 0);
  assert.equal(moveScene(doc, 3, 1), 3);
  assert.deepEqual(doc.scenes.map(s => s.type), ['quiz', 'title', 'end', 'end']);
  assert.equal(addScene({ scenes: [] }, { type: 'title' }), 0);
});

test('the files a script names', () => {
  assert.deepEqual(filesIn(work('a.jpg').text, work('b.mp4', 'a.jpg').text), new Set(['a.jpg', 'b.mp4']));
  assert.equal(filesIn('not json', work('a.jpg').text), null);
});

/** localStorage with room for `room` characters. */
function fakeStorage(room) {
  const m = new Map(), size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return { m, get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k),
    setItem(k, v) { const was = m.get(k); m.set(k, v); if (size() > room) { if (was === undefined) m.delete(k); else m.set(k, was); throw new Error('QuotaExceededError'); } } };
}
const work = (...names) => ({ text: pretty({ scenes: names.map(src => ({ type: 'photo', src })) }), edited: true });

test('saved work comes back, with the photos it uses', () => {
  const box = fakeStorage(10_000), photos = new Map([['a.jpg', 'A'.repeat(50)], ['b.jpg', 'B'], ['unused.jpg', 'U']]);
  assert.deepEqual(createStore(box).load(), { now: null, before: null, photos: new Map() });
  assert.deepEqual(createStore(box).save({ now: work('a.jpg'), before: work('b.jpg') }, photos), { saved: true, lost: [] });
  assert.deepEqual(createStore(box).load(), { now: work('a.jpg'), before: work('b.jpg'), photos: new Map([['a.jpg', 'A'.repeat(50)], ['b.jpg', 'B']]) });
  createStore(box).save({ now: work() }, photos);
  assert.deepEqual([...box.m.keys()], ['kwikwise-kit:now'], 'photos nobody uses are cleared');
});

test('full storage: words are saved first and the lost photos are named', () => {
  const box = fakeStorage(1500), photos = new Map([['a.jpg', 'A'.repeat(900)], ['b.jpg', 'B'.repeat(900)]]);
  assert.deepEqual(createStore(box).save({ now: work('a.jpg', 'b.jpg') }, photos), { saved: true, lost: ['b.jpg'] });
  const long = { text: 'not json '.repeat(120), edited: true };                                   // broken text: kept as typed
  assert.equal(createStore(box).save({ now: long }, photos).saved, true);
  assert.equal(createStore(box).load().now.text, long.text);
  assert.equal(createStore(fakeStorage(5)).save({ now: work() }, photos).saved, false);
  assert.deepEqual(createStore(null).save({ now: work('a.jpg') }, photos), { saved: false, lost: ['a.jpg'] });
  assert.deepEqual(createStore(null).load(), { now: null, before: null, photos: new Map() });
});

test('a table keeps one cell per column', () => {
  const table = readyScene('table'), form = formOf('table'), columns = find('table', 'columns'), rows = find('table', 'rows');
  table.column = 2; table.row = 3;
  removeItem(columns, table, 0, form);
  assert.deepEqual([table.columns, table.rows[0], table.column], [['This', 'That'], ['Low', 'High'], 1]);
  addItem(columns, table, form);
  assert.ok(table.rows.every(r => r.length === 3));
  addItem(rows, table, form);
  assert.equal(table.rows.at(-1).length, 3);
  removeItem(rows, table, 2, form);
  assert.equal(table.row, undefined, 'the lit row is gone');
  assert.deepEqual(problems({ scenes: [table] }), []);
});

test('the gallery names templates that exist, with a scene to show', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), tiles = [...html.matchAll(/data-template="([\w-]+)"(?: data-scene="(\d+)")?/g)];
  assert.equal(tiles.filter(x => x[2]).length, 10);
  for (const [, name, scene] of tiles) { const doc = JSON.parse(readFileSync(new URL(`${name}.json`, dir))); if (scene) assert.ok(doc.scenes[scene - 1], name); }
  assert.deepEqual(readdirSync(dir).filter(f => f.endsWith('.json') && !tiles.some(x => `${x[1]}.json` === f)), [], 'every example can be opened');
});

test('a broken script gets a sentence with the place and the next step', () => {
  assert.throws(() => readScript('{\n "scenes": [\n {"type" "title"}\n]}'), /near line 3\. Look for/);
  assert.throws(() => readScript('  '), /no script yet/);
  assert.throws(() => readScript('{"a": 1}'), /needs a list called "scenes"/);
  assert.throws(() => readScript(`{"scenes": [${'['.repeat(20)}${']'.repeat(20)}]}`), /too many lists/);
  assert.equal(readScript('```json\n{"scenes": []}\n```').scenes.length, 0);
});
