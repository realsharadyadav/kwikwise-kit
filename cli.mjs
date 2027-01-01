#!/usr/bin/env node
// kwikwise-kit dev                              the playground on http://localhost:4400
// kwikwise-kit render script.json [-o out.mp4] [--audio voice.mp3]
// kwikwise-kit check script.json
// No npm packages: Chrome is driven over its DevTools socket and the frames are piped to ffmpeg.
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { musicFilter, voiceSpans } from './src/speech.js';
import { FPS, problems, showsPhoto, sizeOf, timeline } from './src/script.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.gif': 'image/gif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.md': 'text/plain',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg' };
const fail = msg => { console.error(msg); process.exit(1); };

/** Serves the kit, and the clips a script names as /clip/0, /clip/1… Nothing else on the disk can be asked for. */
function serve(port, clips = []) {
  const server = createServer((req, res) => {
    let path;
    try { path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
    const clip = path.match(/^[\\/]clip[\\/](\d+)$/);
    if (clip) { sendClip(req, res, clips[Number(clip[1])]); return; }
    const file = join(ROOT, path.endsWith(sep) ? join(path, 'index.html') : path);
    if (!file.startsWith(ROOT) || path.includes(`${sep}.`) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': `${TYPES[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', () => ok(server)));
}

/** A video player asks for pieces of a file, so this answers ranges. */
function sendClip(req, res, file) {
  if (!file) { res.writeHead(404).end('Not found'); return; }
  const { size } = statSync(file), range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  let from = 0, to = size - 1;
  if (range?.[1]) { from = Number(range[1]); if (range[2]) to = Math.min(to, Number(range[2])); } else if (range?.[2]) from = Math.max(0, size - Number(range[2]));
  if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
  res.writeHead(range ? 206 : 200, { 'Content-Type': TYPES[extname(file).toLowerCase()], 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', ...(range && { 'Content-Range': `bytes ${from}-${to}/${size}` }) });
  const stream = createReadStream(file, { start: from, end: to });
  stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy());
  stream.pipe(res);
}

function findChrome() {
  const known = [process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => join(d, 'Google/Chrome/Application/chrome.exe'))];
  return known.find(p => p && existsSync(p)) || fail('Chrome was not found. Install it, or set CHROME_PATH to its program file.');
}

/** A headless Chrome tab: evaluate(expression) and close(). */
async function openTab(url) {
  const profile = mkdtempSync(join(tmpdir(), 'kwikwise-kit-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise(ok => chrome.once('exit', ok));
  const close = async () => {
    chrome.kill(); await gone;
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* Chrome's helpers may still write there. It is a temporary folder, so the video matters more */ }
  };
  try {
    const endpoint = await new Promise((ok, no) => {
      let log = '';
      chrome.once('error', no); chrome.once('exit', () => no(new Error(`Chrome closed before the render began. Run the command again, or set CHROME_PATH to another Chrome.\n${log}`)));
      chrome.stderr.on('data', d => { log += d; const m = log.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); });
    });
    const ws = new WebSocket(endpoint), waiting = new Map();
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Could not connect to Chrome. Run the command again.')); });
    let id = 0;
    ws.onmessage = e => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } };
    ws.onclose = () => { for (const w of waiting.values()) w.no(new Error('Chrome closed during the render. Run the command again.')); };
    const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
    const { targetId } = await send('Target.createTarget', { url });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).replace(/^\w*Error: /, '').replace(/\n\s+at [\s\S]*$/, ''));
      return r.result.value;
    };
    return { evaluate, close };
  } catch (e) { await close(); throw e; }
}

/** A voice inside the script, as a file ffmpeg can read. It is deleted when the program ends. */
let voiceDir;
function unpackVoice(data, n) {
  if (!voiceDir) { voiceDir = mkdtempSync(join(tmpdir(), 'kwikwise-voice-')); process.on('exit', () => rmSync(voiceDir, { recursive: true, force: true })); }
  const path = join(voiceDir, String(n));
  writeFileSync(path, Buffer.from(data, 'base64'));
  return path;
}

/** The checked script, the clip files it names, and its voices by scene number. A clip's `src` becomes the address the render page asks for. */
function readScript(file) {
  if (!file) fail('Name a script, for example: kwikwise-kit render examples/launch.json');
  let doc;
  try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail(e.code === 'ENOENT' ? `${file} was not found. Check the name, or try examples/launch.json` : e instanceof SyntaxError ? `${file} is not valid JSON: ${e.message}\nLook for a missing comma, quote or bracket there.` : `Could not read ${file}: ${e.message}`); }
  const wrong = problems(doc);
  if (wrong.length) fail(`${file} has problems:\n  - ${wrong.join('\n  - ')}`);
  for (const s of doc.scenes.filter(s => showsPhoto(s) && !/^(https?|data):/i.test(s.src))) {        // a file next to the script
    const path = resolve(dirname(file), s.src), type = TYPES[extname(path).toLowerCase()];
    if (!type?.startsWith('image/')) fail(`${s.src} is not an image this can read. Use PNG, JPG, WebP, AVIF, GIF or SVG.`);
    if (!existsSync(path)) fail(`Photo not found: ${path}\nPut it next to the script, or correct its name in "src".`);
    s.src = `data:${type};base64,${readFileSync(path, 'base64')}`;
  }
  const clips = [];
  doc.scenes.forEach((s, i) => {
    if (s.type !== 'clip' || /^(https?|data):/i.test(s.src)) return;
    const path = resolve(dirname(file), s.src);
    if (!TYPES[extname(path).toLowerCase()]?.startsWith('video/')) fail(`Scene ${i + 1}: ${s.src} is not a video this can read. Use MP4, MOV or WebM.`);
    if (!existsSync(path) || !statSync(path).isFile()) fail(`Scene ${i + 1}: clip not found: ${path}\nPut it next to the script, or correct its name in "src".`);
    if (!clips.includes(path)) clips.push(path);
    s.src = `/clip/${clips.indexOf(path)}`;
  });
  const voices = new Map();
  doc.scenes.forEach((s, i) => {
    if (!s.voice) return;
    const inside = s.voice.match(/^data:audio\/[^,]*;base64,(.*)$/s), path = inside ? unpackVoice(inside[1], i) : resolve(dirname(file), s.voice);
    if (/^(https?|data):/i.test(s.voice) && !inside) fail(`Scene ${i + 1}: "voice" must be a sound file next to the script.`);
    if (!existsSync(path) || !statSync(path).isFile()) fail(`Scene ${i + 1}: voice not found: ${path}\nIn the playground, Download JSON puts your voice inside the script.`);
    voices.set(i, path); s.voice = 'voice';                                                                // the render page only draws
  });
  return { doc, clips, voices };
}

/** ffmpeg arguments for the sound: the --audio file (quieter under a voice), every voice, and every clip with "sound": true, each at its own place. */
function soundArgs(doc, clips, voices, audio) {
  const hears = path => /Stream.*Audio:/.test(spawnSync('ffmpeg', ['-hide_banner', '-i', path], { encoding: 'utf8' }).stderr), { scenes } = timeline(doc), spans = voiceSpans(scenes);
  const spoken = [...voices].map(([i, path]) => ({ path, s: { t0: scenes[i].t0, len: scenes[i].len } }));
  for (const [i, path] of voices) if (!hears(path)) throw new Error(`Scene ${i + 1}: the voice is not a sound ffmpeg can read. Save it as WAV or MP3.`);
  const parts = scenes.filter(s => s.type === 'clip' && s.sound).map(s => ({ path: clips[Number(s.src.match(/^\/clip\/(\d+)$/)?.[1])] ?? s.src, s }))
    .filter(({ path }) => hears(path)).concat(spoken);
  if (!parts.length) return audio ? ['-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : [];
  const inputs = parts.flatMap(({ path, s }) => ['-ss', String(s.start || 0), '-t', String(s.len), '-i', path]), all = parts.length + (audio ? 1 : 0);
  const even = 'aresample=48000,aformat=channel_layouts=stereo', chains = parts.map(({ s }, i) => `[${i + 1}:a:0]${even},adelay=${Math.round(s.t0 * 1000)}:all=1[a${i}]`);
  if (audio) { inputs.push('-i', audio); chains.push(`[${all}:a:0]${even}${spans.length ? `,${musicFilter(spans)}` : ''}[a${all - 1}]`); }
  const mix = `${chains.map((_, i) => `[a${i}]`).join('')}amix=inputs=${all}:duration=longest:normalize=0,alimiter=limit=0.97[mix]`;
  return [...inputs, '-filter_complex', [...chains, mix].join(';'), '-map', '0:v', '-map', '[mix]', '-c:a', 'aac', '-b:a', '192k'];
}

async function render(file, out, audio) {
  const { doc, clips, voices } = readScript(file), { dur } = timeline(doc), frames = Math.round(dur * FPS);
  if (audio && !existsSync(audio)) fail(`Audio file not found: ${audio}\nCheck the name after --audio.`);
  if (spawnSync('ffmpeg', ['-version']).error) fail('ffmpeg was not found. Install it first: https://ffmpeg.org/download.html');
  const server = await serve(0, clips), started = Date.now();
  let tab;
  try {
    tab = await openTab(`http://127.0.0.1:${server.address().port}/render.html`);
    for (let i = 0; !(await tab.evaluate('document.readyState === "complete" && typeof load === "function"')); i++) {
      if (i > 100) throw new Error('The render page did not load. Run the command again.');
      await new Promise(ok => setTimeout(ok, 50));
    }
    await tab.evaluate(`load(${JSON.stringify(doc)})`);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-',
      ...soundArgs(doc, clips, voices, audio), '-t', String(frames / FPS),
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => { ff.once('error', no); ff.once('close', code => (code ? no(new Error(`ffmpeg stopped with code ${code}. Its message is above. Check that the folder of ${out} exists and has room.`)) : ok())); });
    done.catch(() => {}); ff.stdin.on('error', () => {});          // reported by `await done`
    for (let i = 0; i < frames && ff.exitCode === null; i++) {
      const jpg = Buffer.from(await tab.evaluate(`frame(${i / FPS})`), 'base64');
      if (!ff.stdin.write(jpg)) await Promise.race([new Promise(ok => ff.stdin.once('drain', ok)), done]);
      if (process.stdout.isTTY) process.stdout.write(`\r${Math.round((i + 1) / frames * 100)}%  ${i + 1}/${frames} frames`);
    }
    ff.stdin.end();
    await done;
  } finally { await tab?.close(); server.close(); }
  console.log(`${process.stdout.isTTY ? '\r' : ''}${out}: ${dur.toFixed(1)} s, ${sizeOf(doc).join('x')}, ${FPS} fps, rendered in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

const [cmd, ...rest] = process.argv.slice(2);
const option = (...names) => { const i = rest.findIndex(a => names.includes(a)); if (i < 0) return undefined; const [, v] = rest.splice(i, 2); return v ?? fail(`${names[0]} needs a value.`); };
try {
  if (cmd === 'dev') {
    const server = await serve(Number(option('--port') || 4400));
    console.log(`Playground: http://localhost:${server.address().port}  (Ctrl+C stops it)`);
  } else if (cmd === 'render') {
    const out = option('-o', '--out'), audio = option('--audio');
    await render(rest[0], out || (rest[0] || '').replace(/(\.json)?$/, '.mp4'), audio);
  } else if (cmd === 'check') {
    const { doc } = readScript(rest[0]);
    console.log(`OK: ${doc.scenes.length} scenes, ${timeline(doc).dur.toFixed(1)} s`);
  } else {
    console.log('kwikwise-kit dev [--port 4400]\nkwikwise-kit render script.json [-o out.mp4] [--audio voice.mp3]\nkwikwise-kit check script.json');
    if (cmd && !['help', '--help', '-h'].includes(cmd)) process.exitCode = 1;
  }
} catch (e) { fail(e.code === 'EADDRINUSE' ? `Port ${e.port} is in use. Try another one: kwikwise-kit dev --port ${e.port + 1}` : e.message); }
