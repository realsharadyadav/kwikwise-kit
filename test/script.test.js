import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { clipSeconds, startProblem } from '../src/clips.js';
import { SCENES, SIZES, clipTime, problems, sizeOf, timeline } from '../src/script.js';

const dir = new URL('../examples/', import.meta.url);
const one = scene => ({ scenes: [scene] });

const examples = readdirSync(dir).filter(f => f.endsWith('.json'));

for (const f of examples) test(`example ${f} is valid`, () => assert.deepEqual(problems(JSON.parse(readFileSync(new URL(f, dir)))), []));

test('the examples use every scene type', () => {
  const used = new Set(examples.flatMap(f => JSON.parse(readFileSync(new URL(f, dir))).scenes.map(s => s.type)));
  assert.deepEqual(Object.keys(SCENES).filter(t => !used.has(t)), []);
});

test('PROMPT.md describes every scene type and field', () => {
  const prompt = readFileSync(new URL('../PROMPT.md', import.meta.url), 'utf8');
  for (const [type, fields] of Object.entries(SCENES)) {
    const line = prompt.split('\n').find(l => l.startsWith(`- ${type}:`));
    assert.ok(line, type);
    for (const f of Object.keys(fields)) assert.match(line, new RegExp(`\\b${f}\\b`), `${type}.${f}`);
  }
});

test('mistakes are named in plain words', () => {
  assert.match(problems(null)[0], /JSON object/);
  assert.match(problems({ scenes: [] })[0], /at least one scene/);
  assert.match(problems(one({ type: 'constructor' }))[0], /Scene 1: type must be one of/);
  assert.match(problems(one({ type: 'number', label: 'x' }))[0], /needs "value"/);
  assert.match(problems(one({ type: 'bars', title: 'x', items: [{ name: 'a', value: -1 }, { name: 'b', value: 2 }] }))[0], /"items" must be/);
  assert.match(problems({ accent: 'red', ...one({ type: 'end', text: 'x' }) })[0], /accent/);
  assert.match(problems(one({ type: 'quiz', question: 'x', options: ['a', 'b'], answer: 3 }))[0], /only 2 options/);
  for (const from of [2, 11, 4.5, '5']) assert.match(problems(one({ type: 'countdown', from, text: 'x' }))[0], /"from" must be a whole number/);
  const table = { type: 'table', title: 'x', columns: ['a', 'b'], rows: [['1', 2], ['', '4']] };
  assert.deepEqual(problems(one(table)), []);
  assert.match(problems(one({ ...table, rows: [['1', '2'], ['3', '4', '5']] }))[0], /row 2 has 3 texts, but there are 2 columns/);
  assert.match(problems(one({ ...table, column: 3 }))[0], /only 2 columns/);
  assert.match(problems(one({ ...table, row: 0 }))[0], /"row" must be/);
  assert.match(problems(one({ type: 'timeline', title: 'x', events: [{ date: '1', text: 'a' }] }))[0], /2-5/);
  assert.match(problems(one({ type: 'post', text: 'x' }))[0], /needs "name"/);
  assert.match(problems(one({ type: 'photo', src: 'a.jpg', frame: 'round' }))[0], /"frame" must be/);
  assert.match(problems(one({ type: 'end', text: 'x', sec: 0 }))[0], /"sec"/);
  assert.match(problems({ scenes: Array(4).fill({ type: 'end', text: 'x', sec: 60 }) })[0], /longer than/);
});

test('scenes follow each other and captions stay inside their scene', () => {
  const { scenes, dur } = timeline({ scenes: [{ type: 'end', text: 'x', say: 'one two three' }, { type: 'end', text: 'y', sec: 2 }] });
  assert.equal(scenes[1].t0, scenes[0].len);
  assert.equal(dur, scenes[0].len + 2);
  assert.deepEqual(scenes[0].words.map(w => w.w), ['one', 'two', 'three']);
  assert.ok(scenes[0].words.at(-1).t1 <= scenes[0].len);
});

test('a video can be tall, square or wide', () => {
  const doc = size => ({ size, scenes: [{ type: 'end', text: 'x' }] });
  assert.deepEqual(sizeOf({ scenes: [] }), [1080, 1920]);
  assert.deepEqual(sizeOf(doc('1:1')), [1080, 1080]);
  assert.deepEqual(sizeOf(doc('16:9')), [1920, 1080]);
  for (const size of Object.keys(SIZES)) assert.deepEqual(problems(doc(size)), []);
  for (const size of ['4:3', 'toString', null]) assert.match(problems(doc(size))[0], /size must be/);
});

test('a clip starts where it is told and holds its last frame', () => {
  const clip = { type: 'clip', src: 'a.mp4', start: 2 };
  assert.deepEqual(problems(one({ ...clip, sound: true, frame: 'full' })), []);
  assert.match(problems(one({ type: 'clip' }))[0], /needs "src": a video file/);
  assert.match(problems(one({ ...clip, start: -1 }))[0], /"start" must be a number of seconds/);
  assert.match(problems(one({ ...clip, sound: 'yes' }))[0], /"sound"/);
  assert.equal(clipTime(clip, 0.5, 5), 2.5);
  assert.equal(clipTime(clip, 9, 5), 4.999);
  assert.equal(clipTime({}, -1, 5), 0);
  assert.equal(clipSeconds(7.48), 7.4);
  assert.equal(clipSeconds(7.48, 2), 5.4);
  assert.equal(clipSeconds(0.1), 0.5);
  assert.equal(clipSeconds(400), 60);
  const doc = { scenes: [{ type: 'end', text: 'x' }, clip] };
  assert.equal(startProblem(doc, new Map([[1, { duration: 5 }]])), '');
  assert.match(startProblem(doc, new Map([[1, { duration: 1.5 }]])), /Scene 2: the clip is 1.5 s long, so it cannot start at 2 s/);
});

test('the page runs only its own code', async () => {
  const { createHash } = await import('node:crypto'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  assert.equal(inline.length, 1);
  assert.ok(html.includes(`script-src 'self' ${inline[0]};`), `the small script in index.html changed: put ${inline[0]} in the policy above it`);
  assert.doesNotMatch(html, /\son\w+="/);
});
test('very long scripts are refused with a sentence', () => {
  assert.match(problems({ scenes: Array(361).fill({ type: 'title', text: 'x' }) })[0], /There are 361 scenes/);
  assert.match(problems(one({ type: 'list', title: 'x', items: ['a', 'b'.repeat(5001)] }))[0], /"items" is too long/);
  assert.deepEqual(problems(one({ type: 'photo', src: `data:image/png;base64,${'A'.repeat(9000)}` })), []);
});
