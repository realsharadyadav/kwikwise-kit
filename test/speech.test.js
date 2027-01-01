import assert from 'node:assert/strict';
import test from 'node:test';
import { cutTake, findSpeech, fitLengths, musicFilter, musicLevel, placeWords, toWav, voiceSpans } from '../src/speech.js';
import { problems, timeline } from '../src/script.js';

const RATE = 8000;
/** A recording with a hum-like voice in the given stretches and light noise everywhere. */
function recording(seconds, talking, { loud = 0.3, noise = 0.002 } = {}) {
  let seed = 1;
  return Float32Array.from({ length: seconds * RATE }, (_, i) => {
    const t = i / RATE; seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 2 * noise + (talking.some(([a, b]) => t >= a && t < b) ? Math.sin(t * 2 * Math.PI * 180) * loud : 0);
  });
}
const near = (a, b, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);

test('talking is found between the quiet parts', () => {
  for (const o of [{}, { loud: 0.03 }, { noise: 0.02 }]) {
    const found = findSpeech(recording(5, [[1, 2], [2.6, 3.5]], o), RATE);
    assert.equal(found.length, 2);
    [1, 2, 2.6, 3.5].forEach((v, i) => near(found.flat()[i], v));
  }
  assert.equal(findSpeech(recording(3, [[1, 1.5], [1.6, 2]]), RATE).length, 1, 'a tiny gap is not a pause');
  assert.deepEqual(findSpeech(recording(3, []), RATE), []);
  assert.deepEqual(findSpeech(new Float32Array(0), RATE), []);
  near(findSpeech(recording(2, [[0, 2]]), RATE)[0][1], 2);
});

test('a take is cut to its talking and sets the scene length', () => {
  const take = cutTake(recording(6, [[2, 3], [3.5, 4.5]], { loud: 0.1 }), RATE);
  near(take.samples.length / RATE, 2.5 + 0.37); near(take.sec, 2.87 + 0.35);
  near(take.speech[0][0], 0.12); near(take.speech[1][0], 1.62);
  assert.ok(Math.max(...take.samples) > 0.35, 'a quiet take gets louder');
  assert.equal(cutTake(recording(2, []), RATE), null);
  const wav = new DataView(toWav(take.samples, RATE));
  assert.equal(wav.byteLength, 44 + take.samples.length * 2);
  assert.equal(wav.getUint32(24, true), RATE);
});

test('words follow the take and its pauses', () => {
  const say = 'Hello there. This is the second part, you see.'.split(' '), words = placeWords(say, [[0.1, 0.9], [2, 4]]);
  assert.deepEqual(words.map(w => w.w), say);
  assert.ok(words[1].t1 <= 0.91 && words[2].t0 >= 2, 'the full stop is at the pause');
  assert.ok(words.every((w, i) => w.t1 > w.t0 && (!i || w.t0 >= words[i - 1].t1 - 1e-9)));
  near(words.at(-1).t1, 4, 0.001);
  assert.deepEqual(placeWords(['One'], [[0, 1], [2, 3]]), [{ w: 'One', t0: 0, t1: 3 }]);
  assert.equal(placeWords([], [[0, 1]]).length, 0);
  assert.equal(placeWords(Array(300).fill('word'), Array.from({ length: 40 }, (_, i) => [i, i + 0.6])).length, 300);
});

test('a script with takes keeps its rules', () => {
  const scene = { type: 'end', text: 'x', say: 'One two', sec: 3, voice: 'a.wav', speech: [[0.1, 1], [1.5, 2.2]] };
  assert.deepEqual(problems({ scenes: [scene] }), []);
  assert.equal(timeline({ scenes: [scene] }).scenes[0].words[1].t0, 1.5);
  assert.deepEqual(timeline({ scenes: [{ ...scene, say: undefined }] }).scenes[0].words, []);
  for (const speech of ['x', [[1]], [[2, 1]], [[0, 2], [1, 3]], [[-1, 2]]]) assert.match(problems({ scenes: [{ ...scene, speech }] })[0], /"speech" must be/);
  assert.match(problems({ scenes: [{ ...scene, voice: '' }] })[0], /"voice" must be/);
});

test('music is quieter under a voice, in the page and in ffmpeg alike', () => {
  const spans = voiceSpans([{ t0: 0, len: 2 }, { t0: 2, len: 3, voice: 'a', speech: [[0.1, 2.5]] }, { t0: 5, len: 1 }]);
  assert.deepEqual(spans, [[2, 4.5]]);
  for (const [t, v] of [[0, 1], [1.8, 1], [1.9, 0.61], [2, 0.22], [4.5, 0.22], [4.9, 1], [9, 1]]) near(musicLevel(spans, t), v, 0.001);
  assert.equal(musicLevel([], 1), 1);
  const two = [...spans, [6, 7]], expr = musicFilter(two).match(/'(.*)'/)[1];
  const run = new Function('t', 'min', 'max', 'clip', `return ${expr}`);
  for (let t = 0; t < 9; t += 0.13) near(run(t, Math.min, Math.max, (v, a, b) => Math.max(a, Math.min(b, v))), musicLevel(two, t), 0.001);
});

test('scene lengths stretch to a sound', () => {
  const sum = a => a.reduce((x, y) => x + y, 0);
  assert.deepEqual(fitLengths([2, 4], 9), [3, 6]);
  assert.deepEqual(fitLengths([2, 4, 2], 10, [false, true, false]), [3, 4, 3]);
  for (const total of [7.77, 33.33, 100.01]) near(sum(fitLengths([2.4, 3, 5.55, 1], total)), total, 0.001);
  const tight = fitLengths([1, 10], 2); assert.ok(tight[0] === 0.5 && tight[1] === 1.5);
  const wide = fitLengths([1, 10, 1], 90); assert.ok(wide[1] === 60 && wide[0] === 15);
  assert.equal(fitLengths([1, 1], 0.6), null);
  assert.equal(fitLengths([1, 1], 130), null);
  assert.equal(fitLengths([3, 3], 9, [true, true]), null);
});
