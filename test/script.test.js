import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { SCENES, problems, timeline } from '../src/script.js';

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
