import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hasLink, readAnswer, readLink } from '../src/link.js';
import { problems } from '../src/script.js';

const file = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'), page = file('index.html');
const script = { scenes: [{ type: 'number', value: '1,200+', label: '100% "sach" (हाँ) #1' }] }, text = JSON.stringify(script);

test('both kinds of link give the script back', () => {
  assert.deepEqual(readLink(`#v=${encodeURIComponent(text)}`), script);
  assert.deepEqual(readLink(`#s=${Buffer.from(text).toString('base64url')}`), script);
  assert.ok(!hasLink('#view') && !hasLink(''));
});
test('a link an AI wrote a little wrong still opens', () => {
  assert.deepEqual(readLink(`#v=${text}`), script);                                          // not encoded at all, with a bare %
  const words = { scenes: [{ type: 'title', text: 'Hello big world' }] };
  assert.deepEqual(readLink(`#v=${encodeURIComponent(JSON.stringify(words)).replaceAll('%20', '+')}`), words);
  for (const bad of ['#v=', '#v=%7B%22scenes', '#v=%FF']) assert.throws(() => readLink(bad), bad);
});
test('the whole answer of an AI can be pasted', () => {
  const link = `https://x.example/#v=${encodeURIComponent(text)}`;
  for (const answer of [text, `Here you go:\n\`\`\`json\n${JSON.stringify(script, null, 2)}\n\`\`\`\nEnjoy!`, `[Open it](${link})`, `${link.slice(0, 50)}\n${text}`]) assert.deepEqual(readAnswer(answer), script, answer);
  for (const bad of ['', 'Sorry, I cannot.', text.slice(0, -4)]) assert.throws(() => readAnswer(bad), bad);
});
test('the page tells an AI the same rules as PROMPT.md, and its example link works', () => {
  const plain = page.match(/<pre>([^]*?)<\/pre>/)[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  assert.equal(plain.trim(), file('PROMPT.md').replace(/\nTopic:\s*$/, '').trim(), 'copy PROMPT.md into #forai in index.html');
  assert.deepEqual(problems(readLink(page.match(/(#v=%7B[^<]+)</)[1])), []);
});
