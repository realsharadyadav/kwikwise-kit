// node stills.cjs out.png [tall] second second …   a contact sheet, to look at the film without rendering it
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process'), { writeFileSync, mkdtempSync } = require('node:fs'), os = require('node:os'), path = require('node:path');
(async () => { const [out, ...a] = process.argv.slice(2), tall = a[0] === 'tall', seconds = (tall ? a.slice(1) : a).map(Number), d = mkdtempSync(path.join(os.tmpdir(), 'film-'));
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
  await p.goto(`http://localhost:4400/launch/index.html?wait${tall ? '&tall' : ''}`); await p.waitForFunction('window.shoot', null, { timeout: 30000 });
  let n = 0; const s = Date.now(); for (const x of seconds) writeFileSync(path.join(d, `${String(n++).padStart(3, '0')}.jpg`), Buffer.from(await p.evaluate(t => shoot(t), x), 'base64'));
  console.log(`${Math.round((Date.now() - s) / n)} ms a frame`); await b.close();
  const cols = tall ? 6 : 3; execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(d, '%03d.jpg'), '-vf', `scale=${tall ? 330 : 660}:-1,tile=${cols}x${Math.ceil(n / cols)}:padding=6`, '-frames:v', '1', out]); })();
