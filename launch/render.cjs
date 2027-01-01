// node launch/render.cjs out.mp4 [tall]   draws the film in four browsers at once, adds the voice and the music. Needs `npm run dev`, Playwright, ffmpeg and launch/ui.
const { chromium } = require('playwright'), { execFileSync, spawn } = require('node:child_process'), { mkdtempSync, rmSync, writeFileSync } = require('node:fs'), os = require('node:os'), path = require('node:path');
const FPS = 60, PARTS = 4, [out, tall] = process.argv.slice(2), dir = mkdtempSync(path.join(os.tmpdir(), 'film-'));
async function part(n) {
  const browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', e => { console.error(e.message); process.exit(1); });
  await page.goto(`http://localhost:4400/launch/index.html?wait${tall ? '&tall' : ''}`); await page.waitForFunction('window.shoot');
  const all = Math.round(await page.evaluate('dur') * FPS), a = Math.round(all * n / PARTS), z = Math.round(all * (n + 1) / PARTS), file = path.join(dir, `${n}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-threads', '1', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.once('close', c => (c ? no(new Error(`ffmpeg: ${c}`)) : ok())));
  for (let i = a; i < z; i++) if (!ff.stdin.write(Buffer.from(await page.evaluate(t => shoot(t), i / FPS), 'base64'))) await new Promise(ok => ff.stdin.once('drain', ok));
  ff.stdin.end(); await done; await browser.close(); return file;
}
(async () => {
  const files = await Promise.all([...Array(PARTS).keys()].map(part)), list = path.join(dir, 'list.txt'), wav = path.join(dir, 'music.wav');
  writeFileSync(list, files.map(f => `file '${f}'`).join('\n')); execFileSync('python3', [path.join(__dirname, 'music.py'), wav]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out]);
  rmSync(dir, { recursive: true, force: true });
})();
