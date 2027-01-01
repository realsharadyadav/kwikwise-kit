// A script or a share link from a stranger must not run code, put HTML into the page, or freeze it.
import { readyScene, types } from '../src/forms.js';
import { problems } from '../src/script.js';

const HTML = `"'><img src=x onerror="window.pwned=1"><script>window.pwned=1</script><svg onload="window.pwned=1">\${window.pwned=1}{{pwned=1}}`;
const SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" onload="window.top.pwned=1"><script>window.top.pwned=1</script><foreignObject width="90" height="90"><img xmlns="http://www.w3.org/1999/xhtml" src="x" onerror="window.top.pwned=1"/></foreignObject><rect width="90" height="90"/></svg>')}`;
const ADDRESSES = ['javascript:window.pwned=1', 'data:text/html,<script>window.pwned=1</script>', SVG, `x" onerror="window.pwned=1`, '../../../../etc/passwd', 'file:///etc/passwd'];
const fill = (v, text) => (typeof v === 'string' ? text : Array.isArray(v) ? v.map(x => fill(x, text)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'from' || k === 'frame' || k === 'type' || k === 'winner' ? x : fill(x, text)])) : v);
const link = script => `#s=${Buffer.from(typeof script === 'string' ? script : JSON.stringify(script)).toString('base64url')}`;

export default async function safety(kit, { ok, base }) {
  const { ev, run, status } = kit;
  const shape = () => ev(`[...document.querySelectorAll('script,iframe,object,embed,link,img,svg:not(.icon svg),[onerror],[onload],[srcdoc]')].length`);
  const clean = async what => { await kit.nap(150); ok(!(await ev('window.pwned')) && await shape() === plain, what, { pwned: await ev('window.pwned'), elements: await shape(), plain }); };
  const openAll = () => run(`for (const c of document.querySelectorAll('#cards > li .open')) { c.click(); await new Promise(r => setTimeout(r, 40)); }`);
  await kit.go(); const plain = await shape();

  const scenes = types().map(type => ({ ...fill({ ...readyScene(type), ...(type === 'number' && { kicker: 'x' }), ...(type === 'photo' || type === 'clip' ? { title: 'x', sub: 'x' } : {}) }, HTML), say: HTML }));
  const script = { handle: HTML, scenes: scenes.map(s => ({ ...s, sec: 0.5 })) };
  ok(!problems(script).length, `hostile text in every field of ${scenes.length} scene types, and the script counts as good`, problems(script));
  await kit.go(link(script)); await openAll(); await run(`document.getElementById('play').click(); for (let i = 0; i <= 20; i++) { const s = document.getElementById('seek'); s.value = i / 20; s.dispatchEvent(new Event('input')); }`); await clean('from a share link, with every card opened and every scene drawn');
  await run(`document.getElementById('tab-json').click()`); await kit.paste(script); await run(`document.getElementById('tab-scenes').click()`); await openAll(); await clean('pasted as JSON');
  await kit.go(link({ scenes: ADDRESSES.flatMap(src => [{ type: 'photo', src }, { type: 'clip', src }, { type: 'post', name: 'x', text: 'x', src }, { type: 'title', text: 'x', voice: src }]) })); await openAll(); await kit.nap(800); await clean('hostile addresses for photos, clips and voices');
  await kit.go(link({ size: HTML, look: HTML, accent: HTML, handle: 7, [HTML]: HTML, scenes: [{ type: HTML, [HTML]: 1 }, null, 7, 'x', [], { type: 'list', title: {}, items: { length: 3 } }] })); await openAll(); await clean(`wrong kinds of values: ${(await status()).split('\n')[0]}`);
  for (const word of ['constructor', '__proto__', 'toString']) { await kit.go(link(`{"size":"${word}","look":"${word}","scenes":[{"type":"${word}"},{"__proto__":{"pwned":1},"type":"title","text":"x"}]}`)); await run(`document.getElementById('addscene').click(); await new Promise(r => setTimeout(r, 300)); document.getElementById('picker').close();`); await clean(`the word ${word} as size, look and type`); }
  ok(await ev('({}).pwned === undefined'), 'nothing was added to every object');

  // the page's own rule: even if HTML got in one day, its code would not run
  await run(`const s = document.createElement('script'); s.textContent = 'window.pwned = 1'; document.body.append(s); s.remove(); const d = document.createElement('div'); d.innerHTML = '<img src="data:," onerror="window.pwned=1">'; document.body.append(d); await new Promise(r => setTimeout(r, 300)); d.remove();`);
  ok(!(await ev('window.pwned')), 'the page refuses scripts that are not the kit’s own');

  // broken and very large input: a sentence, soon, and the page still works
  const long = 'word '.repeat(400_000), deep = '['.repeat(100_000);
  const LARGE = { 'an empty box': '', 'half a script': '{"scenes": [{"type": "title", "te', 'not a script': '[1, 2]', 'the word null': 'null', 'lists 100,000 deep': `{"scenes": [${deep}${']'.repeat(100_000)}]}`, 'lists that never end': deep,
    '20,000 scenes': { scenes: Array(20_000).fill({ type: 'title', text: 'x' }) }, 'a text of 2 million letters': { scenes: [{ type: 'title', text: long }] }, 'a caption of 2 million letters': { scenes: [{ type: 'title', text: 'x', say: long }] }, 'a list of 300,000 points': { scenes: [{ type: 'list', title: 'x', items: Array(300_000).fill('x') }] } };
  for (const [what, text] of Object.entries(LARGE)) {
    const from = Date.now(); await kit.paste(text); const said = await status(), took = Date.now() - from - 450;
    ok(said.length > 20 && !/call stack|execute|undefined/i.test(said) && said.length < 400 && !/^\d+ scenes/.test(said) && took < 4000, `${what} (${took} ms): ${said.split('\n')[0].slice(0, 110)}`, { said: said.slice(0, 300), took });
  }
  const full = { scenes: types().map(type => ({ ...fill(readyScene(type), 'wide words '.repeat(450)), sec: 0.5 })) }; let from = Date.now(); await kit.paste(full);
  ok(Date.now() - from < 15_000, `the longest text that is allowed, in every field at once: ${Date.now() - from - 450} ms`, Date.now() - from);
  await kit.paste({ scenes: [{ type: 'title', text: 'Fine' }] }); ok(/^1 scenes/.test(await status()), 'after all that the page still works', await status());

  // who hears about it: only the addresses a script itself names
  if (kit.requests) { const away = [...new Set(kit.requests.filter(u => !u.startsWith(base) && !/^(data|blob|about|chrome|edge|javascript|file):/.test(u)))]; ok(!away.length, 'the page asked no other site for anything', away); }
}
