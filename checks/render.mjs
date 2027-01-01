// node checks/render.mjs: the command-line render, with a photo, a clip and its sound. Every picture of the clip must be the right one.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'kk render ')), cli = fileURLToPath(new URL('../cli.mjs', import.meta.url)), started = Date.now();     // a folder with a space in its name
let bad = 0;
const ok = (good, what, more) => { console.log(`  ${good ? 'ok  ' : 'FAIL'} ${what}${good ? '' : `: ${JSON.stringify(more)}`}`); if (!good) bad++; };
const ffmpeg = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 28 }); if (r.error || r.status) throw new Error(`ffmpeg: ${r.error?.message ?? r.stderr}`); return r; };
const kit = (...a) => spawnSync(process.execPath, [cli, ...a], { cwd: dir, encoding: 'utf8' });
ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=800x600', '-frames:v', '1', join(dir, 'my photo.png'));
ffmpeg('-f', 'lavfi', '-i', 'color=black:s=180x320:r=30:d=2', '-f', 'lavfi', '-i', 'sine=440:d=2', '-vf', "geq=lum='if(mod(floor(N/pow(2,floor(X/30))),2),235,16)':cb=128:cr=128", '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '10', '-c:a', 'aac', join(dir, 'clip.mp4'));
writeFileSync(join(dir, 'video.json'), JSON.stringify({ scenes: [{ type: 'photo', src: 'my photo.png', sec: 1 }, { type: 'clip', src: 'clip.mp4', frame: 'full', sound: true, sec: 2 }, { type: 'end', text: 'Bye', sec: 0.5 }] }));
const r = kit('render', 'video.json', '-o', 'out.mp4'); ok(r.status === 0, `it renders: ${r.stdout.trim()}`, r.stderr);
if (!r.status) {
  const { streams } = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,width,height,nb_read_frames', '-of', 'json', join(dir, 'out.mp4')], { encoding: 'utf8' }).stdout), video = streams.find(s => s.width);
  ok(video.width === 1080 && video.height === 1920 && Number(video.nb_read_frames) === 105 && streams.length === 2, '105 pictures, 1080x1920, with sound', streams);
  const raw = ffmpeg('-i', join(dir, 'out.mp4'), '-vf', 'scale=36:64:flags=area,format=gray', '-f', 'rawvideo', '-').stdout, seen = [];
  for (let n = 30; n < 90; n++) { let v = 0; for (let bar = 0; bar < 6; bar++) if (raw[n * 2304 + 24 * 36 + Math.floor(18 + (bar - 2.5) * 6.9)] > 110) v |= 1 << bar; seen.push(v); }
  const wrong = seen.filter((v, i) => v !== i); ok(wrong.length <= 1, 'every picture of the clip is in its place', seen);       // one may be lost in the cut between scenes
}
const lost = kit('render', 'nothing.json'); ok(lost.status === 1 && /was not found/.test(lost.stderr) && !/\bat \S+:\d+/.test(lost.stderr), 'a wrong name gets a sentence', lost.stderr);
rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
console.log(`render on ${process.platform}: ${bad ? `${bad} FAILED` : 'all passed'} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
process.exit(bad ? 1 : 0);
