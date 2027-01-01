// node checks/same.mjs 4a2c7c9: does this code still draw the videos of an older version pixel for pixel?
// Both versions draw in the same browser, without the graphics card: with it, Chrome moves canvases on and off the card as it likes, and even the same code gives slightly different pixels.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freePort, nap, openKit } from './browser.mjs';

const ref = process.argv[2], ROOT = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'kk-same-')), old = join(dir, 'old');
if (!ref) { console.error('Name a commit, for example: node checks/same.mjs HEAD~1'); process.exit(1); }
mkdirSync(old);
for (const [program, args] of [['git', ['-C', ROOT, 'archive', '-o', join(dir, 'old.tar'), ref]], ['tar', ['-xf', join(dir, 'old.tar'), '-C', old]]]) if (spawnSync(program, args, { stdio: 'inherit' }).status) process.exit(1);
const servers = [], serve = async root => { const port = await freePort(), s = spawn(process.execPath, [join(root, 'cli.mjs'), 'dev', '--port', String(port)], { stdio: 'ignore' }); servers.push(s); for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await nap(50); } } return `http://127.0.0.1:${port}/`; };
const names = readdirSync(join(old, 'examples')).filter(f => f.endsWith('.json')), kit = await openKit('chrome', '', ['--disable-gpu', '--disable-accelerated-2d-canvas']), seen = [];
for (const base of [await serve(old), await serve(ROOT)]) {
  await kit.open(`${base}render.html`); await kit.until(`document.readyState === 'complete' && typeof load === 'function'`, 'the render page');
  const out = {};
  for (const name of names) {
    const script = JSON.parse(readFileSync(join(old, 'examples', name)));
    for (const look of ['dark', 'cream', 'light']) out[`${name} ${look}`] = await kit.run(`
      const { createPlayer, loadPhotos } = await import('./src/player.js'), { sizeOf } = await import('./src/script.js'), doc = { ...${JSON.stringify(script)}, look: '${look}' }, c = document.createElement('canvas');
      [c.width, c.height] = sizeOf(doc); const cx = c.getContext('2d', { willReadFrequently: true }), photos = await loadPhotos(doc, x => '${base}examples/' + x), p = createPlayer(c, doc, { photos }), sums = [];
      for (const s of p.scenes) for (const k of [0.1, 0.5, 0.9]) { p.draw(s.t0 + s.len * k); sums.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', cx.getImageData(0, 0, c.width, c.height).data))].slice(0, 8).join('-')); }
      return sums;`);
  }
  seen.push(out);
}
const all = Object.keys(seen[0]), other = all.filter(k => String(seen[0][k]) !== String(seen[1][k]));
console.log(other.length ? `DIFFERENT: ${other.join(', ')}` : `the same pixels: ${names.length} examples of ${ref} in three looks, ${all.reduce((n, k) => n + seen[0][k].length, 0)} pictures`);
await kit.close(); for (const s of servers) s.kill(); rmSync(dir, { recursive: true, force: true });
process.exit(other.length ? 1 : 0);
