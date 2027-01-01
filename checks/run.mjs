// node checks/run.mjs [--browser chrome|edge|firefox|safari] [flow editor safety access sync]
// Needs the browser and ffmpeg. The pictures, clips and sounds are made here and thrown away at the end.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freePort, nap, openKit } from './browser.mjs';

const args = process.argv.slice(2), b = args.indexOf('--browser'), browser = b < 0 ? 'chrome' : args.splice(b, 2)[1];
const ROOT = fileURLToPath(new URL('..', import.meta.url)), ALL = ['flow', 'editor', 'safety', 'access', 'sync'], names = args.length ? args : ALL;
const dir = mkdtempSync(join(tmpdir(), 'kk-media-')), port = await freePort();
const server = spawn(process.execPath, [join(ROOT, 'cli.mjs'), 'dev', '--port', String(port)], { stdio: 'inherit' });
const ffmpeg = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 28 }); if (r.error || r.status) throw new Error(`ffmpeg: ${r.error?.message ?? r.stderr}`); return r; };
const base = `http://127.0.0.1:${port}/`, lines = [];
let bad = 0, known = 0, version = browser;
for (let i = 0; i < 100; i++) { try { await fetch(base); break; } catch { await nap(50); } }

for (const name of names) {
  const { default: check } = await import(`./${name}.mjs`), from = Date.now();
  console.log(`\n${name}`);
  let kit, group = 0;
  const ok = (good, what, more) => { console.log(`  ${good ? 'ok  ' : 'FAIL'} ${what}${good || more === undefined ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`); if (!good) group++; };
  try {
    kit = await openKit(browser, base); ({ version } = kit);
    await check(kit, { ok, dir, ffmpeg, base, browser, note: text => { if (/^KNOWN/.test(text)) known++; console.log(`  note ${text}`); lines.push(`- ${name}: ${text}`); } });
    const mistakes = await kit.mistakes(); ok(!mistakes.length, 'no errors in the page', mistakes);
  } catch (e) { ok(false, `${name} stopped`, e.message); } finally { await kit?.close().catch(e => console.log(`  (closing: ${e.message})`)); }
  bad += group; lines.unshift(`- ${name}: ${group ? `**${group} failed**` : 'passed'} (${((Date.now() - from) / 1000).toFixed(0)} s)`);
}
server.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
console.log(`\n${version} on ${process.platform}: ${bad ? `${bad} FAILED` : 'all passed'}${known ? `, apart from ${known} known problem` : ''}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${version} on ${process.platform}\n${lines.join('\n')}\n`);
process.exit(bad ? 1 : 0);
