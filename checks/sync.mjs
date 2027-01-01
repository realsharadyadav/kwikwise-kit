// Is the clip in the recording the clip of the preview? Every picture of the test clip carries its own number as six upright bars, black or white.
// A recording is made in real time, so a busy computer may drop or delay pictures. What must hold on any computer:
// it opens with the clip's first picture, never runs backwards, comes to its last one, and most pictures are in time.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FPS = 30, LONG = 2, BITS = 6;                     // 60 pictures need six bars
export default async function sync(kit, { ok, dir, ffmpeg, note, browser }) {
  const clip = join(dir, 'bars.mp4');
  ffmpeg('-f', 'lavfi', '-i', `color=black:s=180x320:r=${FPS}:d=${LONG}`, '-vf', `geq=lum='if(mod(floor(N/pow(2,floor(X/30))),2),235,16)':cb=128:cr=128`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '10', clip);
  await kit.go(); await kit.click('#way-hand'); await kit.click('#blank'); await kit.paste({ scenes: [{ type: 'clip', src: 'x.mp4', frame: 'full', sec: LONG }] });
  await kit.give('#video', 'bars.mp4', 'video/mp4', readFileSync(clip));
  await kit.until(`/^1 scenes/.test(document.getElementById('status').textContent)`, 'the clip');
  await new Promise(done => setTimeout(done, 1200));                          // the preview is now in the middle of the clip
  await kit.click('#record'); await kit.until('kkFiles.length', 'the recording', 60_000);
  const file = await kit.saved(), path = join(dir, file.name); writeFileSync(path, file.bytes);
  const times = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'csv=p=0', path], { encoding: 'utf8' }).stdout.trim().split('\n').map(parseFloat);
  const raw = ffmpeg('-i', path, '-vf', 'scale=36:64:flags=area,format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-').stdout, size = 36 * 64, seen = [];
  for (let n = 0; (n + 1) * size <= raw.length; n++) { let v = 0; for (let bar = 0; bar < BITS; bar++) if (raw[n * size + 24 * 36 + Math.floor(18 + (bar - 2.5) * 6 * 1.15)] > 110) v |= 1 << bar; seen.push(v); }
  const off = seen.map((v, i) => Math.abs(v - Math.min(FPS * LONG - 1, (times[i] - times[0]) * FPS))), middle = [...off].sort((a, b) => a - b)[off.length >> 1];
  ok(seen[0] <= 2, 'the recording opens with the first picture of the clip', seen.slice(0, 6));
  ok(seen.every((v, i) => !i || v >= seen[i - 1] - 2), 'the clip never runs backwards', seen);
  // Known: on GitHub's virtual Macs, which have no graphics card, Safari's clip can stand still while it is recorded. Its clock runs on, but the canvas gets an old picture.
  // The page then asks people to look at the file. This is reported as KNOWN on every run, not as passed.
  const fine = seen.at(-1) >= FPS * LONG - 6 && middle <= 6;
  if (browser === 'safari' && !fine) { note(`KNOWN PROBLEM: the clip stood still at picture ${seen.at(-1)} of ${FPS * LONG}`); ok(/check that your clip moves/.test(await kit.status()), 'the page asks to check the clip', await kit.status()); return; }
  ok(seen.at(-1) >= FPS * LONG - 6, 'it comes to the end of the clip', seen.slice(-5));
  ok(middle <= 6, 'most pictures are within a fifth of a second', { middle });      // the page itself steps in at 0.3 s. The measured number is in the note
  note(`${seen.length} pictures, half of them within ${(middle / FPS * 1000).toFixed(0)} ms of the clip, the worst ${(Math.max(...off) / FPS * 1000).toFixed(0)} ms`);
}
