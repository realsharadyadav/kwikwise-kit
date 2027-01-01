// What a newcomer does, from the first page to a file that plays. Runs in every browser.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default async function flow(kit, { ok, dir, ffmpeg, note }) {
  const { ev, until, click, doc, status } = kit;
  await kit.go();
  ok(await ev(`document.documentElement.classList.contains('picking')`), 'a newcomer sees the templates');
  await click('#way-any');
  await kit.run(`document.getElementById('answer').value = 'Here it is:\\n{"scenes":[{"type":"card"}]}'`); await click('#openanswer');
  await until(`/needs "title"/.test(document.getElementById('waynote').textContent)`, 'the mistake of the AI'); ok(true, 'a mistake of the AI is named');
  await kit.run(`document.getElementById('answer').value = 'Here it is:\\n{"scenes":[{"type":"card","title":"From an AI"}]} Enjoy!'`); await click('#openanswer');
  await until(`/^1 scenes?/.test(document.getElementById('status').textContent)`, 'the answer of the AI'); ok((await doc()).scenes[0].title === 'From an AI', 'the answer of an AI opens as a video');
  await click('#templates');
  await until(`document.querySelectorAll('.tiles canvas.drawn').length > 2`, 'template pictures'); ok(true, 'template pictures are drawn');
  await click('[data-template=t-countdown]');
  await until(`!document.documentElement.classList.contains('picking') && /^\\d+ scenes/.test(document.getElementById('status').textContent)`, 'the template to open'); ok(true, `a template opens: ${await status()}`);
  await kit.type('.card.on .body input[type=text], .card.on .body textarea', 'My own words');
  ok(JSON.stringify(await doc()).includes('My own words'), 'typing changes the script');

  const before = (await doc()).scenes.length;
  await click('#addscene'); await until(`document.querySelector('#picker').open`); await click('#picker [data-type=list]');
  await until(`JSON.parse(document.getElementById('json').value).scenes.length === ${before + 1}`, 'the new scene'); ok(true, 'a scene is added from the picker');

  // a short video with words, a photo and a clip
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=1200x900', '-frames:v', '1', join(dir, 'photo.png'));
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=360x640:r=30:d=2', '-f', 'lavfi', '-i', 'sine=440:d=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', '-movflags', '+faststart', join(dir, 'clip.mp4'));
  await kit.paste({ scenes: [{ type: 'title', text: 'One', sec: 1 }, { type: 'photo', src: 'mine.png', sec: 1 }, { type: 'clip', src: 'mine.mp4', frame: 'full', sound: true, sec: 1.5 }] });
  ok(/needs a photo/.test(await status()), 'the page says which photo is missing', await status());
  await kit.give('#file', 'photo.png', 'image/png', readFileSync(join(dir, 'photo.png')));
  await until(`JSON.parse(document.getElementById('json').value).scenes[1].src === 'photo.png' && /needs a clip/.test(document.getElementById('status').textContent)`, 'the photo'); ok(true, 'a photo goes into its scene');
  await kit.give('#video', 'clip.mp4', 'video/mp4', readFileSync(join(dir, 'clip.mp4')));
  await until(`/^3 scenes/.test(document.getElementById('status').textContent)`, 'the clip'); ok(true, 'an MP4 clip goes into its scene');
  const want = await ev(`Number(document.getElementById('status').textContent.match(/, ([\\d.]+) s/)[1])`);

  await click('#record');
  await until(`kkFiles.length || document.getElementById('status').className === 'bad'`, 'the recording', 60_000);
  const file = await kit.saved();
  ok(Boolean(file), 'the recording is saved', await status());
  if (!file) return;
  const path = join(dir, file.name); writeFileSync(path, file.bytes);
  const probe = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,codec_name,width,height,nb_read_frames', '-of', 'json', path], { encoding: 'utf8' }).stdout || '{}').streams ?? [], video = probe.find(x => x.codec_type === 'video'), audio = probe.find(x => x.codec_type === 'audio');
  ok(video?.width === 1080 && video.height === 1920 && video.nb_read_frames > 5, 'ffmpeg reads every frame of it, 1080x1920', probe);
  const mute = /without sound/.test(await status());                              // the page noticed that this computer cannot play sound
  if (mute) { ok(!audio, 'this computer has no sound, and the page says so'); note('sound not tested: no sound device here'); } else ok(Boolean(audio), 'the clip’s sound is in it', probe);
  // and the browser that made it can play it: three moments, three different pictures
  const seen = await kit.run(`
    const v = document.createElement('video'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(kkFiles.at(-1).blob); c.width = 27; c.height = 48;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('it does not play')); setTimeout(() => no(new Error('it does not load')), 20000); });
    const sums = [], ended = new Promise(ok => { v.onended = ok; setTimeout(ok, 30000); });                // played, not searched: a recording from Firefox has no list of places to jump to
    await v.play();
    for (const at of [0.5, 1.6, 2.7]) { while (v.currentTime < at && !v.ended) await new Promise(ok => setTimeout(ok, 30)); x.drawImage(v, 0, 0, 27, 48); sums.push([...x.getImageData(0, 0, 27, 48).data].filter((_, i) => i % 4 < 3)); }
    await ended; const long = v.currentTime;
    return { long, sums };`);
  const apart = (a, b) => a.reduce((n, p, i) => n + Math.abs(p - b[i]), 0) / a.length;
  const read = [0.5, 1.6, 2.7].map(at => [...ffmpeg('-ss', String(at), '-i', path, '-frames:v', '1', '-vf', 'scale=27:48:flags=area,format=rgb24', '-f', 'rawvideo', '-').stdout]);
  const scenes = [apart(read[0], read[1]), apart(read[1], read[2])], played = seen.sums.map((x, i) => apart(x, read[i]));
  ok(scenes.every(x => x > 8), 'words, photo and clip are all in the file', scenes);
  ok(played.every(x => x < 30) || played.every((x, i) => x < Math.min(...read.filter((_, n) => n !== i).map(r => apart(seen.sums[i], r)))), 'this browser plays it back and shows the same three', played);
  ok(seen.long > want * 0.8, `it is as long as the video: ${seen.long.toFixed(1)} s for ${want} s`);
  note(`recorded ${file.name} (${video?.codec_name}${audio ? ` + ${audio.codec_name}` : ''}), ${seen.long.toFixed(1)} s, ${video?.nb_read_frames} frames`);
}
