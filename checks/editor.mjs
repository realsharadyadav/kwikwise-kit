// Scenes as cards, work that must not get lost, links, and a voice. Runs in every browser.
export default async function editor(kit, { ok, base, note }) {
  const { ev, run, until, click, doc, status } = kit, types = async () => (await doc()).scenes.map(s => s.type).join();
  const act = (i, what) => run(`document.querySelectorAll('#cards .open')[${i}].click(); document.querySelector('#sheet [data-do=${what}]').click()`);
  await kit.go(); await click('#way-hand'); await click('#blank'); await until(`document.querySelectorAll('#cards > li').length === 2`);
  await kit.paste({ look: 'cream', scenes: [{ type: 'title', text: 'One' }, { type: 'quote', text: 'Two' }, { type: 'end', text: 'Three' }] });
  await act(0, 'down'); ok(await types() === 'quote,title,end', 'a scene moves', await types());
  await act(0, 'copy'); ok(await types() === 'quote,quote,title,end', 'a scene is copied', await types());
  await act(1, 'delete'); ok(await types() === 'quote,title,end', 'a scene is deleted', await types());
  await click('#toast .act'); await until(`JSON.parse(document.getElementById('json').value).scenes.length === 4`, 'undo'); ok(true, 'and comes back with Undo');
  await run(`document.querySelector('input[name=size][value="16:9"]').click()`); await until(`document.querySelector('.stage canvas').width === 1920`, 'the wide shape'); ok(true, 'the shape changes');

  const mine = await ev(`document.getElementById('json').value`);
  await kit.nap(500); await kit.go(); ok(await ev(`document.getElementById('json').value`) === mine, 'the work is still here after a reload');
  await click('#templates'); await click('[data-template=t-tips]'); await until(`!document.getElementById('back').hidden`, 'Bring back'); await click('#back');
  await until(`document.getElementById('json').value === ${JSON.stringify(mine)}`, 'the old work'); ok(true, 'a template does not lose the work on screen');

  await run(`window.copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.copied = t; } } });`);
  await click('#tab-json'); await click('#share'); await until('window.copied', 'the link'); const link = await ev('window.copied');
  await kit.go(link.slice(base.length + (link.includes('index.html') ? 10 : 0))); ok(await types() === 'quote,quote,title,end', 'a share link opens the same video', await types());
  await kit.go(`#v=${encodeURIComponent('{"scenes":[{"type":"title","text":"100% mine (yes)"}]}')}`); ok((await doc()).scenes[0].text === '100% mine (yes)', 'a link written by an AI opens its video', await status());
  for (const bad of ['#v=', '#v=%7B%22scenes', '#s=', '#s=%%%', link.slice(link.indexOf('#'), -9)]) {
    await kit.go(bad); ok(/share link does not work|This link has a mistake/.test(await status()) && await ev(`document.getElementById('json').value`) === mine, `a cut link says so and keeps the work (${bad.slice(0, 8)})`, await status());
  }

  await click('#tab-json'); await kit.paste(`${mine.slice(0, 60)}`); ok(/mistake/.test(await status()), 'broken JSON is explained', await status());
  await click('#tab-scenes'); ok(await ev(`!document.getElementById('trouble').hidden`), 'and the Scenes tab says where to fix it'); await click('#tab-json'); await kit.paste(mine); await click('#tab-scenes'); ok(await ev(`document.querySelectorAll('#cards > li').length`) === 4, 'mended, the scenes are back');

  if (!(await ev(`(async () => { const ac = new AudioContext(); await Promise.race([ac.resume(), new Promise(ok => setTimeout(ok, 3000))]); return ac.state === 'running'; })()`))) { note('voice not tested: no sound device here'); return; }
  // a voice: a made-up tone stands in for the microphone, 0.5 s quiet, 1 s loud, quiet again
  await run(`const made = async () => { const ac = new AudioContext(); await ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), out = ac.createMediaStreamDestination(), at = ac.currentTime; g.gain.value = 0; g.gain.setValueAtTime(0.4, at + 0.5); g.gain.setValueAtTime(0, at + 1.5); o.connect(g).connect(out); o.start(); return out.stream; };
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} }); navigator.mediaDevices.getUserMedia = made;`);
  await click('#tab-media'); await click('#speak'); await until(`document.getElementById('booth').open`, 'the voice window'); await click('#booth .rec'); await kit.nap(600);
  await until(`document.querySelector('#booth .rec').textContent !== 'Record' && !document.querySelector('#booth .rec').disabled`, 'the recording to start'); await kit.nap(2300); await click('#booth .rec');
  await until(`JSON.parse(document.getElementById('json').value).scenes.some(s => s.voice)`, `the take (${await ev(`document.querySelector('#booth .say').textContent`)})`); const take = (await doc()).scenes.find(s => s.voice);
  ok(take.sec > 0.8 && take.sec < 3, `a voice is recorded and cut to its talking: ${take.sec} s`, take); await click('#booth .done');
}
