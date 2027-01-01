// The playground page: it ties the script, the preview, the cards and the files together.
import { createHome } from './home.js';
import { hasLink, readAnswer, readLink } from './link.js';
import { LOOKS, copyable } from './motion.js';
import { createPlayer, loadPhotos } from './player.js';
import { MAX_SECONDS, SIZES, problems, showsPhoto, sizeOf, timeline } from './script.js';
import { clipBox, clipSeconds, follow, loadClips, openClip, seekTo, startProblem } from './clips.js';
import { createCards, createPicker, restOf } from './editor.js';
import { createGallery } from './gallery.js';
import { FRESH, addScene, createStore, filesIn, moveScene, nameOf, parse, pretty, put, readScript, readyScene } from './forms.js';
import { createRecorder } from './recorder.js';
import { fitLengths, musicLevel, voiceSpans } from './speech.js';
import { createVoices, decode as decodeSound } from './voice.js';
const $ = id => document.getElementById(id), canvas = document.querySelector('.stage canvas'), json = $('json');
canvas.getContext('2d', copyable());        // the first call decides how the preview is drawn
/** False when a recording holds sound but no picture. */
const hasPicture = blob => new Promise(ok => {
  const v = document.createElement('video'), url = URL.createObjectURL(blob), end = good => { clearTimeout(late); URL.revokeObjectURL(url); ok(good); }, late = setTimeout(end, 5000, true);
  v.muted = true; v.onloadedmetadata = () => end(v.videoWidth > 0); v.onerror = () => end(true); v.src = url;
});
let latest = 0, player, t = 0, playing = true, last = 0, recorder = null, busy = false;
let stopAt = null;                         // the preview rests here after showing the scene that is open

/** `calm`: nothing to act on, so it is read aloud but not shown. */
const say = (msg, bad = false, calm = false) => { if ($('status').textContent !== msg) $('status').textContent = msg; $('status').className = bad ? 'bad' : calm ? 'calm' : ''; };
const setPlaying = on => { syncSound(on, true); playing = on; $('play').classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); };

// The script. The JSON box holds it as text; `doc` is the same thing read, or null while the text is broken.
let doc = null, broken = '';
function readBox() {
  try {
    doc = readScript(json.value); broken = ''; unpackVoices();
  } catch (e) { doc = null; broken = e.message; }
}
const needDoc = () => { readBox(); if (!doc) throw new Error(broken); return doc; };

// Saved work and photos. Both stay in this browser.
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: everything works, nothing is kept */ }
// Light or dark. The script in index.html set it before the first paint; the system decides until the person does.
const root = document.documentElement, night = matchMedia('(prefers-color-scheme:dark)'), THEME = 'kwikwise-kit:theme';
const setTheme = mode => { root.dataset.theme = mode; $('theme').setAttribute('aria-checked', String(mode === 'dark')); };
let chosen = false;
try { chosen = Boolean(storage?.getItem(THEME)); } catch { /* blocked */ }
setTheme(root.dataset.theme);
$('theme').onclick = () => { chosen = true; setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); try { storage?.setItem(THEME, root.dataset.theme); } catch { /* no room: it holds until the page closes */ } };
night.addEventListener('change', () => { if (!chosen) setTheme(night.matches ? 'dark' : 'light'); });

const store = createStore(storage), stored = store.load(), uploads = stored.photos;       // uploads: name → data URL
let before = stored.before, edited = false, shared = false, saving;
const clips = new Map(), box = clipBox(), boxed = new Map();      // clips: name → { file, url }; boxed: name → is it kept in this browser? (undefined while saving)
const takes = new Map();                   // voice recordings: name → { file, sound }, sound is a promise of its AudioBuffer, or of null
const addTake = (name, file) => takes.set(name, { file, sound: decodeSound(file).catch(() => null) });
/** Keep the clip and voice files that the open video and the last one use, and let go of the others. */
function keepClips() {
  const used = filesIn(json.value, ...(before ? [before.text] : []));
  if (!used) return;                                                // broken text: cannot tell, so keep all
  for (const name of boxed.keys()) if (!used.has(name)) { boxed.delete(name); box.drop(name); }
  for (const [name, { file }] of [...clips, ...takes]) if (used.has(name) && !boxed.has(name)) { boxed.set(name, undefined); box.put(name, file).then(ok => { if (boxed.has(name)) boxed.set(name, ok); keep(); }); }
}
function keep() {
  clearTimeout(saving); saving = null; keepClips();
  const { saved, lost } = store.save({ now: { text: json.value, edited }, before }, uploads);
  for (const [name, ok] of boxed) if (ok === false) lost.push(name);
  const kept = $('kept').textContent = !saved ? 'Not saved: this browser has no room. Download the JSON to keep it.' : lost.length ? `Words saved. No room here to save ${lost.join(', ')}.` : [...boxed.values()].includes(undefined) ? 'Saving…' : 'Saved in this browser';
  $('kept').className = !saved || lost.length ? '' : 'calm';
  $('heard').textContent = !saved || lost.length ? kept : '';          // read aloud only when something was not kept
}
/** The person changed something: save it soon. */
function touch() {
  if (shared) {                                                     // a shared video becomes their own on the first change
    shared = false; history.replaceState(null, '', location.pathname + location.search);
    if (stored.now?.edited) { before = stored.now; $('back').hidden = false; }
  }
  if (!deleted.length) hideToast();
  edited = true; clearTimeout(saving); saving = setTimeout(keep, 300);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !recorder && playing) { stopAt = null; setPlaying(false); } });
addEventListener('pagehide', () => { if (saving) keep(); });
/** Open another video. The one it replaces can be brought back. */
async function replace(text, isEdited = false) {
  closeGallery();
  if (edited) before = { text: json.value, edited };
  else if (shared && stored.now?.edited) before = stored.now;
  if (shared) { shared = false; history.replaceState(null, '', location.pathname + location.search); }
  edited = isEdited; $('back').hidden = !before;
  deleted.length = 0; hideToast(); cards.close();
  const done = show(text); keep();
  await done;
}

const gone = new Set(), samples = src => `examples/${src}`;        // gone: names that did not load, so they are not asked for again
const photoUrl = src => uploads.get(src) ?? (/^(https?|data):/i.test(src) ? src : gone.has(src) ? 'data:,' : samples(src));
let typing, lacking = '';                  // lacking: which scene still needs its photo
async function update() {
  clearTimeout(typing); typing = null;
  const mine = ++latest;
  if (!doc) { say(broken, true); return; }
  if (!doc.scenes.length) { player = null; canvas.getContext('2d').reset(); say('No scenes yet. Press + to add one.'); return; }
  try {
    const script = structuredClone(doc), [photos, videos, spoken] = await Promise.all([loadPhotos(script, photoUrl), loadClips(script, clipUrl), loadTakes(script)]);
    if (mine !== latest) return;              // a newer edit is already on its way
    const next = createPlayer(canvas, script, { photos, clips: videos });
    drawShape(script); player = next; drawn = JSON.stringify(doc); sounds = spoken; spans = voiceSpans(next.scenes);
    if (!playing && cards.open >= 0) { t = restAt(cards.open); } else if (stopAt !== null && cards.open >= 0) stopAt = endAt(cards.open);
    t = Math.min(t, player.dur - 0.01);
    pictures(); player.draw(t); cards.recheck(); lacking = '';
    for (const s of player.scenes) if (showsPhoto(s) && player.missing.includes(s.src) && !/^(https?|data):/i.test(s.src)) gone.add(s.src);
    const at = player.scenes.findIndex((s, i) => (showsPhoto(s) && !photos.has(s.src)) || (s.type === 'clip' && !videos.has(i))), late = startProblem(script, videos), mute = player.scenes.findIndex(s => s.voice && !spoken.has(s.voice));
    if (at >= 0) {
      const what = player.scenes[at].type === 'clip' ? 'clip' : 'photo'; lacking = `Scene ${at + 1} needs a ${what}. Open it and press Choose ${what}.`; say(lacking);
    } else if (late) { lacking = late; say(late, true);
    } else if (mute >= 0) { lacking = `Scene ${mute + 1} has a voice that is not in this browser. Open it and press Record again, or Remove voice.`; say(lacking, true);
    } else say(`${player.scenes.length} scenes, ${player.dur.toFixed(1)} s`, false, true);
  } catch (e) { if (mine === latest) say(e.message, true); }
}
// The pictures on the strip: each scene at its rest, copied from the preview. Only what changed is drawn again.
let drawn = '';                            // the script the player was made from
const shown = new WeakMap();               // canvas → what it shows
function pictures() {
  if (!player || !doc || recorder || JSON.stringify(doc) !== drawn) return;
  const { scenes, ...head } = doc;
  cards.pictures().forEach((small, i) => {
    const s = player.scenes[i], now = JSON.stringify([head, scenes[i], player.missing.includes(s?.src)]);
    if (!s || shown.get(small) === now) return;
    shown.set(small, now); small.height = 168; small.width = Math.round(168 * canvas.width / canvas.height);
    const pen = small.getContext('2d');
    if (s.type !== 'clip') { player.draw(restAt(i)); pen.drawImage(canvas, 0, 0, small.width, small.height); return; }
    const x = small.width / 2;                // a clip would have to jump to its place first, so it gets a sign
    pen.fillStyle = '#0c1419'; pen.fillRect(0, 0, small.width, 168); pen.fillStyle = '#f4f8fa'; pen.beginPath(); pen.moveTo(x - 14, 64); pen.lineTo(x + 20, 84); pen.lineTo(x - 14, 104); pen.fill();
  });
  player.draw(t);
}
const clipUrl = src => clips.get(src)?.url ?? (/^(https?|data):/i.test(src) ? src : 'data:,');
/** Give the preview the shape of the video. */
function drawShape(d) {
  const [w, h] = sizeOf(d), main = document.querySelector('main');
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  canvas.style.aspectRatio = `${w}/${h}`; main.classList.toggle('wide', w > h); main.classList.toggle('square', w === h);
}
const restAt = i => { const s = player?.scenes[i]; return s ? s.t0 + restOf(s) : t; };
/** Where the preview stops when it plays one scene: at its rest, or after its voice. */
const endAt = i => { const s = player?.scenes[i]; return s?.voice ? s.t0 + Math.min(s.len - 0.01, Math.max(restOf(s), s.speech?.at(-1)?.[1] ?? 0)) : restAt(i); };
function soon() { clearTimeout(typing); typing = setTimeout(update, 120); }
/** Put a whole script on the page and play it from the start. */
function show(text) { json.value = text; readBox(); drawView(); t = 0; stopAt = null; setPlaying(true); return update(); }

// Two views of one script
const VIEWS = ['scenes', 'look', 'media', 'json'];
let view = 'scenes';
function drawTabs() {
  for (const v of VIEWS) { const on = v === view; $(`view-${v}`).hidden = !on || (!doc && v !== 'json'); $(`tab-${v}`).setAttribute('aria-selected', String(on)); $(`tab-${v}`).tabIndex = on ? 0 : -1; }
  $('trouble').hidden = Boolean(doc) || view === 'json'; $('strip').hidden = !doc || view === 'json';
  $('trouble').firstElementChild.textContent = `The scenes cannot be shown yet. Nothing you typed is lost. ${broken}`;
}
function drawView() {
  drawTabs();
  if (!doc) return;
  const look = Object.hasOwn(LOOKS, doc.look ?? 'dark') ? doc.look ?? 'dark' : 'dark';
  for (const r of document.getElementsByName('look')) r.checked = r.value === look;
  for (const r of document.getElementsByName('size')) r.checked = r.value === (Object.hasOwn(SIZES, doc.size ?? '') ? doc.size : '9:16');
  drawAccent(); $('handle').value = typeof doc.handle === 'string' ? doc.handle : '';
  cards.render(); pictures();
}
function drawAccent() {
  const own = doc.accent === undefined;
  $('accent').value = /^#[0-9a-f]{6}$/i.test(doc.accent) ? doc.accent : LOOKS[Object.hasOwn(LOOKS, doc.look ?? '') ? doc.look : 'dark'].accent;
  $('ownaccent').disabled = own;
}
function setView(v, focus = false) { if (view === 'json') readBox(); view = v; drawView(); if (focus) $(`tab-${v}`).focus(); }
/** A card, or a picker above the cards, changed `doc`. */
function changed() { json.value = pretty(doc); touch(); soon(); }

const cards = createCards($('cards'), $('sheet'), {
  doc: () => doc, edited: changed, move: (i, by) => moveScene(doc, i, by), auto: i => { const s = player?.scenes[i]; return s && doc?.scenes[i]?.sec === undefined ? s.len : 0; },
  async moved(i) { json.value = pretty(doc); touch(); await update(); if (i >= 0) visit(i); else if (player && !playing) { t = restAt(player.scenes.findLastIndex(s => s.t0 <= t)); player.draw(t); } },
  picked(i) { if (view !== 'scenes') { view = 'scenes'; drawTabs(); } visit(i); }, removed(scene, at) { deleted.push({ scene, at }); offerUndo(true); }, choose(i, kind) { fileFor = i; $(kind === 'clip' ? 'video' : 'file').click(); },
  voice: i => { const name = doc?.scenes[i]?.voice; return !name ? '' : takes.has(name) ? 'here' : 'missing'; },
  speak(i, what) { if (what === 'record') openBooth(i); else if (what === 'play') visit(i); else removeTake(doc.scenes[i]); },
});
/** Play one scene, then rest on its finished picture. */
function visit(i) {
  const s = player?.scenes[i];
  if (!s || recorder) return;
  t = s.t0; stopAt = endAt(i); setPlaying(true);
}

// Undo for deleted scenes, and other one-button messages
const deleted = [];
function toast(text, action, run, focus) {
  $('toast').hidden = false; $('toast').querySelector('span').textContent = text;      // shown first, so that it is read aloud
  const act = $('toast').querySelector('.act'); act.textContent = action; act.onclick = run;
  if (focus) act.focus();
}
function hideToast() { $('toast').hidden = true; }
$('toast').querySelector('.x').onclick = () => { hideToast(); if (view === 'scenes') cards.focus(deleted.at(-1)?.at ?? 0); };
function offerUndo(focus) {
  const d = deleted.at(-1);
  if (!d) { hideToast(); return; }
  toast(`Deleted “${nameOf(d.scene?.type)}”.`, 'Undo', async () => {
    try { needDoc(); } catch (e) { say(e.message, true); return; }
    deleted.pop();
    const at = Math.min(d.at, doc.scenes.length);
    doc.scenes.splice(at, 0, d.scene); changed(); setView('scenes'); await update(); cards.show(at); offerUndo(false); cards.focus(at);
  }, focus);
}

/** Put a scene before the closing one and open it. */
async function insert(scene) {
  const at = addScene(needDoc(), scene);
  json.value = pretty(doc); touch(); await reveal(at);
}
async function reveal(at) { view = 'scenes'; drawView(); await update(); cards.show(at, { focus: true }); }
const openPicker = createPicker($('picker'), { doc: () => doc, photoUrl, add: type => insert(readyScene(type)).catch(e => say(e.message, true)) });

// Sound: your file plays with the preview and goes into the recording. It is not part of the JSON.
let sound = null, mix = null;
/** Start the sound system. False when it does not start, as on a computer without a sound device. */
const wake = ac => Promise.race([ac.resume().then(() => true, () => false), new Promise(ok => setTimeout(ok, 2000, false))]).then(() => ac.state === 'running');
/** One place where sounds meet: the speakers and the recording both listen to it. */
function mixer() {
  if (!mix) { const ac = new AudioContext(); mix = { ac, out: ac.createMediaStreamDestination(), plugged: new WeakSet(), voice: ac.createGain(), music: ac.createGain() }; for (const g of [mix.voice, mix.music]) { g.connect(ac.destination); g.connect(mix.out); } }
  return mix;
}
function plug(el, through) {
  const { ac, out, plugged } = mixer();
  if (plugged.has(el)) return;
  const from = ac.createMediaElementSource(el); plugged.add(el);
  if (through) from.connect(through); else { from.connect(ac.destination); from.connect(out); }
}
function syncSound(on, seek = false) {
  if (!sound) return;
  const { el } = sound;
  if (t >= el.duration) { el.pause(); return; }
  if (seek || Math.abs(el.currentTime - t) > 0.3) el.currentTime = t;
  if (on && el.paused) el.play().catch(() => {}); else if (!on) el.pause();
}
async function addSound(file) {
  const el = new Audio(URL.createObjectURL(file));
  await new Promise((ok, no) => { el.onloadedmetadata = ok; el.onerror = () => no(new Error('This browser cannot play that sound. Choose an MP3 file.')); });
  plug(el, mixer().music); mixer().ac.resume();
  sound = { el };
  $('sound').querySelector('.name').textContent = 'Remove sound'; $('fit').hidden = false;
  t = 0; setPlaying(true);
  const length = Number.isFinite(el.duration) ? el.duration : 0;
  say(`Sound added (${length.toFixed(1)} s). ${player && length > player.dur + 0.5 ? `The video is ${player.dur.toFixed(1)} s, so the end is cut. Fit video to sound makes them equal.` : 'It will be in the recording.'}`);
}
function removeSound() {
  sound.el.pause(); URL.revokeObjectURL(sound.el.src); sound = null;
  $('sound').querySelector('.name').textContent = 'Add sound'; $('fit').hidden = true; say('Sound removed.');
}

// Your voice: a take per scene. The script names it in "voice"; "speech" and "sec" hold its timing, so the captions need no sound file.
let sounds = new Map(), spans = [];        // of the video on screen: name → AudioBuffer, and when a voice is heard
const voices = createVoices(mixer), firstSec = new WeakMap();       // firstSec: scene → the "sec" it had before its take
async function loadTakes(d) {
  const out = new Map();
  await Promise.all([...new Set(d.scenes.map(s => s?.voice))].map(async name => { const buffer = await takes.get(name)?.sound; if (buffer) out.set(name, buffer); }));
  return out;
}
const takeName = i => { let name; do name = `voice-${i + 1}-${Math.random().toString(36).slice(2, 6)}.wav`; while (takes.has(name)); return name; };
/** A downloaded script holds its voices inside. Take them out, so the text stays readable. */
function unpackVoices() {
  let found = false;
  doc?.scenes?.forEach?.((s, i) => {
    const m = typeof s?.voice === 'string' && s.voice.match(/^data:(audio\/[\w.+-]+)[^,]*;base64,(.*)$/s);
    if (!m) return;
    try { const name = takeName(i), file = new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] }); addTake(name, file); s.voice = name; found = true; } catch { /* broken data: the scene says its voice is missing */ }
  });
  if (found) json.value = pretty(doc);
}
function saveTake(s, { file, speech, sec }) {
  const i = doc.scenes.indexOf(s);
  if (i < 0) return;
  if (!s.voice) firstSec.set(s, s.sec);
  const name = takeName(i); addTake(name, file);
  Object.assign(s, { voice: name, speech, sec }); changed();
}
function removeTake(s) {
  delete s.voice; delete s.speech;
  const clip = s.type === 'clip' && player?.clips.get(doc.scenes.indexOf(s));
  put(s, 'sec', firstSec.has(s) ? firstSec.get(s) : clip ? clipSeconds(clip.duration, s.start || 0) : undefined); firstSec.delete(s); changed();
}
let heardOut = null;                       // ends the wait of Listen
const booth = createRecorder($('booth'), {
  scenes: () => doc.scenes, context: () => { const { ac } = mixer(); ac.resume(); return ac; }, edited: changed, save: saveTake, remove: removeTake, has: s => takes.has(s?.voice),
  async play(s) {
    const buffer = await takes.get(s.voice)?.sound, { ac } = mixer();
    if (!buffer) return;
    if (!(await wake(ac))) { say('This browser could not start the sound. Connect a speaker or headphones, then press Listen again.', true); return; }
    const from = ac.currentTime; voices.sync(buffer, 0);
    await new Promise(ok => { const timer = setTimeout(ok, (buffer.duration - (ac.currentTime - from)) * 1000); heardOut = () => { clearTimeout(timer); ok(); }; });
    heardOut = null;
  },
  hush() { voices.stop(); heardOut?.(); },
  at(i) { if (player?.scenes[i] && !playing) { t = restAt(i); player.draw(t); } },
  async closed(i) { drawView(); await update(); if (view === 'scenes') cards.focus(i); },
});
function openBooth(i) {
  try { needDoc(); if (!doc.scenes.length) throw new Error('Add a scene first.'); } catch (e) { say(e.message, true); return; }
  stopAt = null; setPlaying(false); booth.open(Math.min(Math.max(i, 0), doc.scenes.length - 1));
}
/** Make the scenes together as long as the sound. Scenes with a take keep their length. */
function fitToSound() {
  needDoc();
  const wrong = problems(doc).filter(x => !x.startsWith('The video is longer')), total = Math.floor(sound.el.duration * 100) / 100;
  if (wrong.length) throw new Error(wrong.join('\n'));
  if (!Number.isFinite(total)) throw new Error('The length of this sound is not known. Save it as MP3 and add it again.');
  if (total > MAX_SECONDS) throw new Error(`The sound is ${total.toFixed(1)} s. A video lasts ${MAX_SECONDS} s at most, so cut the sound first.`);
  const { scenes } = timeline(doc), fixed = scenes.map(s => Boolean(s.voice)), lengths = fitLengths(scenes.map(s => s.len), total, fixed), was = json.value;
  if (!lengths) throw new Error(`${scenes.length} ${scenes.length === 1 ? 'scene' : 'scenes'} cannot last ${total.toFixed(1)} s: a scene lasts 0.5 to 60 s${fixed.includes(true) ? ', and scenes with your voice keep their length' : ''}. Add or remove a scene.`);
  doc.scenes.forEach((s, i) => { if (!fixed[i]) s.sec = lengths[i]; });
  changed(); drawView(); t = 0; stopAt = null; setPlaying(true);
  toast(`The video now lasts as long as the sound: ${total.toFixed(1)} s.`, 'Undo', () => { hideToast(); json.value = was; readBox(); drawView(); changed(); });
}

let fileFor = -1;                          // the scene whose "Choose photo" or "Choose clip" was pressed
async function addPhoto(file, into) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('This browser cannot open that image. Try a JPG or PNG.'); }
  const k = Math.min(1, 2160 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height);      // off the graphics card: Safari cannot always read from it
  let name = file.name || 'photo';
  for (let n = 2; uploads.has(name); n++) name = `${n}-${file.name || 'photo'}`;
  needDoc(); uploads.set(name, c.toDataURL('image/webp', 0.9));
  const empty = s => showsPhoto(s) && !uploads.has(s.src) && !/^(https?|data):/i.test(s.src);
  const at = ['photo', 'post'].includes(doc.scenes[into]?.type) ? into : doc.scenes.findIndex(empty);      // fill an empty spot first
  if (at < 0) { await insert({ type: 'photo', src: name, title: 'Your photo' }); return; }
  doc.scenes[at].src = name; json.value = pretty(doc); touch(); await reveal(at);
}

async function addClip(file, into) {
  const url = URL.createObjectURL(file);
  let video;
  say('Opening the clip…');
  try { video = await openClip(url); } catch { URL.revokeObjectURL(url); throw new Error('This browser cannot play that clip. Try an MP4 (H.264) or a WebM file.'); }
  const same = f => f && f.size === file.size && f.lastModified === file.lastModified;
  let name = file.name || 'clip.mp4';
  for (let n = 2; clips.has(name) && !same(clips.get(name).file); n++) name = `${n}-${file.name}`;
  needDoc();
  if (!clips.has(name)) clips.set(name, { file, url });
  const empty = s => s?.type === 'clip' && !clips.has(s.src) && !/^(https?|data):/i.test(s.src), at = doc.scenes[into]?.type === 'clip' ? into : doc.scenes.findIndex(empty);
  const s = at < 0 ? { ...readyScene('clip') } : doc.scenes[at], fits = clipSeconds(video.duration, s.start < video.duration ? s.start : 0);
  s.src = name; if (!(s.start < video.duration)) delete s.start;
  s.sec = s.say ? Math.max(fits, Math.ceil(timeline({ scenes: [{ ...s, sec: undefined }] }).dur * 10) / 10) : fits;       // the scene lasts as long as the clip, or its caption
  if (at < 0) { await insert(s); return; }
  json.value = pretty(doc); touch(); await reveal(at);
}

function loop(now) {
  const step = Math.min(0.1, (now - last) / 1000); last = now;
  if (player && playing) {
    t += step;
    if (stopAt !== null && t >= stopAt) { t = Math.min(stopAt, restAt(player.scenes.findLastIndex(s => s.t0 <= stopAt))); stopAt = null; setPlaying(false); }
    else if (t >= player.dur) { if (recorder) { t = player.dur - 0.001; recorder.stop(); setPlaying(false); } else { t = 0; syncSound(true, true); } }
    player.draw(t); syncSound(playing);
  }
  if (player && !$('booth').open) {
    const s = playing && sounds.size ? player.scenes.findLast(x => x.t0 <= t) : null, buffer = s && t < s.t0 + s.len && sounds.get(s.voice);
    if (buffer && navigator.userActivation?.hasBeenActive !== false) { if (mixer().ac.state === 'suspended') mix.ac.resume(); voices.sync(buffer, t - s.t0); } else voices.stop();
    if (sound) mix.music.gain.setTargetAtTime(musicLevel(spans, t), mix.ac.currentTime, 0.015);
  }
  if (player) follow(player, t, playing, () => { if (!playing) player?.draw(t); });
  if (player) { $('seek').value = t / player.dur; $('time').textContent = `${t.toFixed(1)} s`; const spoken = `${Math.round(t)} of ${Math.round(player.dur)} seconds`; if ($('seek').getAttribute('aria-valuetext') !== spoken) $('seek').setAttribute('aria-valuetext', spoken); cards.mark(player.scenes.findLastIndex(s => s.t0 <= t)); }
  requestAnimationFrame(loop);
}

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); say(done); } catch { say('The browser blocked copying. Allow this page to use the clipboard, then press it again.', true); }
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
const encode = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const dataUrl = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('A voice could not be read. Record that scene again, then press Download JSON.')); r.readAsDataURL(file); });
/** The script with its photos and voices inside. */
const packed = async d => ({ ...d, scenes: await Promise.all(d.scenes.map(async s => ({ ...s, ...(uploads.has(s?.src) && { src: uploads.get(s.src) }), ...(takes.has(s?.voice) && { voice: await dataUrl(takes.get(s.voice).file) }) }))) });

async function example(name) {
  const r = await fetch(samples(`${name}.json`));
  if (!r.ok) throw new Error(`The ${name} video did not load. Check your connection and press it again.`);
  return r.text();
}

for (const v of VIEWS) $(`tab-${v}`).onclick = () => setView(v);
$('dock').onkeydown = e => {
  const at = VIEWS.indexOf(view), to = { ArrowLeft: at + 3, ArrowUp: at + 3, ArrowRight: at + 1, ArrowDown: at + 1, Home: 0, End: 3 }[e.key];
  if (to !== undefined) { e.preventDefault(); setView(VIEWS[to % 4], true); }
};
$('trouble').querySelector('button').onclick = () => { setView('json'); json.focus(); };
json.oninput = () => { touch(); clearTimeout(typing); typing = setTimeout(() => { readBox(); update(); }, 250); };
for (const r of document.getElementsByName('size')) r.onchange = () => { put(doc, 'size', r.value === '9:16' ? undefined : r.value); changed(); };
for (const r of document.getElementsByName('look')) r.onchange = () => { doc.look = r.value; drawAccent(); changed(); };
$('accent').oninput = e => { doc.accent = e.target.value.toUpperCase(); drawAccent(); changed(); };
$('ownaccent').onclick = () => { delete doc.accent; drawAccent(); changed(); $('accent').focus(); };
$('handle').oninput = e => { put(doc, 'handle', e.target.value.trim() || undefined); changed(); };
// Templates: what someone without a video sees first
const texts = new Map(), templateText = name => { if (!texts.has(name)) { const got = example(name); texts.set(name, got); got.catch(() => texts.delete(name)); } return texts.get(name); };
const picking = () => document.documentElement.classList.contains('picking');
let choosing = '';
const source = {
  load: async name => JSON.parse(await templateText(name)), photoUrl: samples,
  async pick(name) {
    choosing = name; $('gnote').textContent = '';
    try {
      const text = await templateText(name);
      if (choosing !== name || !picking()) return;                     // another one was pressed meanwhile
      await replace(text); cards.show(0, { focus: true });
      if (before) toast('Your last video is kept.', 'Bring it back', bringBack);
    } catch { $('gnote').textContent = 'This video did not load. Check your connection and press it again.'; }
  },
};
const gallery = createGallery($('gallery'), source);
const home = createHome({ ...source, $, seen: () => picking() && !document.hidden, names: [...document.querySelectorAll('.tiles [data-template]')].map(b => ({ name: b.dataset.template, title: b.querySelector('span').textContent, scene: Number(b.dataset.scene), at: Number(b.dataset.at) })) });
function openGallery(byHand = false) {
  if (byHand) home.way('hand');                     // at the start it may come after a first press, so it leaves the way alone
  setPlaying(false); stopAt = null; hideToast(); $('gnote').textContent = ''; $('unpick').hidden = !json.value;
  document.documentElement.classList.add('picking'); scrollTo(0, 0);
}
function closeGallery() { choosing = ''; gallery.stop(); if (picking()) { document.documentElement.classList.remove('picking'); scrollTo(0, 0); } }
$('templates').onclick = () => { openGallery(true); $('galleryh').focus({ preventScroll: true }); };
$('unpick').onclick = () => { closeGallery(); $('templates').focus(); };
$('blank').onclick = async () => {
  await replace(pretty(structuredClone(FRESH)));
  cards.show(0, { focus: true });
  if (before) toast('Started fresh. Your last video is kept.', 'Bring it back', bringBack);
};
/** Swap the open video with the one it replaced. */
async function bringBack() {
  if (!before) return;
  const { text } = before;
  before = null; await replace(text, true); $('tab-scenes').focus();
}
$('back').onclick = bringBack;
$('addscene').onclick = () => { try { needDoc(); openPicker(); } catch (e) { say(e.message, true); } };
$('play').onclick = canvas.onclick = () => { if (!recorder) { stopAt = null; setPlaying(!playing); } };
const goTo = to => { if (!player || recorder) return; stopAt = null; setPlaying(false); t = Math.max(0, Math.min(to, player.dur - 0.01)); player.draw(t); };
$('seek').oninput = e => goTo(e.target.value * player?.dur);
$('seek').onkeydown = e => { const by = { ArrowLeft: -0.5, ArrowDown: -0.5, ArrowRight: 0.5, ArrowUp: 0.5 }[e.key]; if (by) { e.preventDefault(); goTo(t + by); } };      // the slider's own step is too small for a key
$('bigger').onclick = () => { const on = document.querySelector('.stage').classList.toggle('big'); $('bigger').setAttribute('aria-pressed', String(on)); };
$('speak').onclick = () => openBooth(cards.open);
$('fit').onclick = () => { try { fitToSound(); } catch (e) { say(e.message, true); } };
$('sound').onclick = () => (sound ? removeSound() : $('audio').click());
$('audio').onchange = async e => {
  const [file] = e.target.files; e.target.value = '';
  if (file) await addSound(file).catch(err => say(err.message, true));
};
$('photo').onclick = () => { fileFor = -1; $('file').click(); };
$('file').onchange = async e => {
  const [file] = e.target.files; e.target.value = '';
  if (file) await addPhoto(file, fileFor).catch(err => say(err.message, true));
};
$('clip').onclick = () => { fileFor = -1; $('video').click(); };
$('video').onchange = async e => {
  const [file] = e.target.files; e.target.value = '';
  if (file) await addClip(file, fileFor).catch(err => say(err.message, true));
};
const clipNames = () => { try { return [...new Set(parse(json.value).scenes.filter(s => s?.type === 'clip' && clips.has(s.src)).map(s => s.src))]; } catch { return []; } };
$('save').onclick = async () => {
  let text = json.value, voiced = false;
  try { const d = parse(text); voiced = d.scenes.some(s => takes.has(s?.voice)); if (voiced || d.scenes.some(s => uploads.has(s?.src))) text = pretty(await packed(d)); } catch { voiced = false; /* save it as typed */ }
  download(new Blob([text], { type: 'application/json' }), 'short.json');
  const names = clipNames();
  if (voiced && !names.length) say('Saved. Your voice is inside this file, so send it only to people who may hear it.');
  if (names.length) say(`Saved. ${voiced ? 'Your voice is inside this file. ' : ''}The JSON does not hold your clip. Keep ${names.join(', ')} next to it, and choose it again if you open the JSON here.`);
};
$('share').onclick = () => {
  try {
    if (needDoc().scenes.some(s => uploads.has(s?.src) || String(s?.src).startsWith('data:'))) { say('Your photos stay on this device, so a link cannot carry them. Use Download JSON instead.', true); return; }
    const voiced = doc.scenes.some(s => s?.voice), bare = { ...doc, scenes: doc.scenes.map(s => { if (!s?.voice) return s; const { voice, ...rest } = s; return rest; }) };
    copy(`${location.origin}${location.pathname}#s=${encode(JSON.stringify(bare))}`, (clipNames().length ? 'Link copied. Your clip is not in it: it stays on this device, so others see “Add a clip” there.' : voiced ? 'Link copied.' : 'Link copied. The whole script is inside it.') + (voiced ? ' Your voice is not in the link: others see the video without it.' : '')); } catch (e) { say(e.message, true); }
};
// The first page: a message for an AI that reads pages, or a prompt for any other AI and a box for its answer.
const topic = () => $('topic').value.trim();
const message = () => `Read ${location.origin}${location.pathname} and follow its instructions for AI assistants. Make me a video about: ${topic()}`;
const needTopic = () => { if (topic()) return true; $('waynote').textContent = 'Type a topic first.'; $('topic').focus(); return false; };
/** Copy, and say so on the button itself. */
async function copyFrom(button, text) {
  const was = button.dataset.name ??= button.textContent;
  try { await navigator.clipboard.writeText(text); $('waynote').textContent = ''; button.textContent = $('heard').textContent = 'Copied'; setTimeout(() => { button.textContent = was; }, 2000); } catch { $('waynote').textContent = 'The browser blocked copying. Allow this page to use the clipboard, then press it again.'; }
}
$('askai').onclick = () => { if (needTopic()) copyFrom($('askai'), message()); };
$('askclaude').onclick = () => { if (needTopic()) { $('waynote').textContent = ''; window.open(`https://claude.ai/new?q=${encodeURIComponent(message())}`, '_blank', 'noopener'); } };
$('topic').onkeydown = e => { if (e.key === 'Enter') $($('pane-any').hidden ? 'askclaude' : 'prompt').click(); };
$('prompt').onclick = async () => {
  if (!needTopic()) return;
  try {
    const r = await fetch('PROMPT.md');
    if (!r.ok) throw new Error();
    await copyFrom($('prompt'), `${(await r.text()).trim()} ${topic()}`);
  } catch { $('waynote').textContent = 'The prompt did not load. Check your connection and press it again.'; }
};
function openAnswer() {
  const text = $('answer').value.trim();
  if (!text) { $('waynote').textContent = 'Paste the answer of the AI first.'; $('answer').focus(); return; }
  let script;
  try { script = readAnswer(text); } catch { $('waynote').textContent = 'There is no complete video script in this answer. Copy the whole answer, or ask the AI for it again.'; return; }
  const wrong = problems(script);
  if (wrong.length) { $('waynote').textContent = `The AI made a mistake. Send it this and paste the new answer: ${wrong.join(' ')}`; return; }
  $('answer').value = $('waynote').textContent = '';
  replace(pretty(script), true).catch(e => say(e.message, true));
}
$('openanswer').onclick = openAnswer;
$('answer').onpaste = () => setTimeout(openAnswer);
$('record').onclick = async () => {
  if (recorder || busy) return;
  busy = true;
  try { needDoc(); const wrong = problems(doc); if (wrong.length) throw new Error(wrong.join('\n')); await update(); if (lacking) throw new Error(lacking); } catch (e) { say(e.message, true); return; } finally { busy = false; }
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(x => window.MediaRecorder?.isTypeSupported(x));
  if (!type || !canvas.captureStream) { say('This browser cannot record a video. Press Copy share link or Download JSON, and record it in Chrome on a computer.', true); return; }
  let broke = false;
  const chunks = [], lock = on => { $('editor').inert = on; $('toast').inert = on; for (const x of ['record', 'play', 'seek']) $(x).disabled = on; };
  const loud = player.scenes.flatMap((s, i) => (s.type === 'clip' && s.sound && player.clips.has(i) ? [player.clips.get(i)] : []));
  lock(true); stopAt = null;
  t = 0; setPlaying(false);
  await Promise.all(player.scenes.map((s, i) => (player.clips.has(i) ? seekTo(player.clips.get(i), s.start || 0).catch(() => {}) : null)));      // every clip stands at its first frame
  player.draw(0); await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));        // the stream opens with what the page shows, so show the first picture before it
  const stream = canvas.captureStream(30);
  let silent = false;
  if (sound || loud.length || sounds.size) { const { ac, out } = mixer(); loud.forEach(plug); if (await wake(ac)) stream.addTrack(out.stream.getAudioTracks()[0].clone()); else silent = true; }
  try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 }); } catch { lock(false); say('The recording did not start. Reload the page and press Record video again. Your work is kept.', true); return; }
  recorder.onerror = () => { broke = true; };
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.onstop = async () => {
    const mp4 = type.startsWith('video/mp4');
    recorder = null; lock(false);
    const made = new Blob(chunks, { type });
    if (broke || !made.size || !(await hasPicture(made))) { say('Nothing was recorded. Press Record video again. If it happens again, this browser cannot do it: press Copy share link or Download JSON, and record it in Chrome on a computer.', true); return; }
    download(made, mp4 ? 'short.mp4' : 'short.webm'); say(silent ? 'Saved to your downloads, but without sound: this browser could not start the sound. Connect a speaker or headphones, reload the page and record again.' : copyable() && player.clips.size ? 'Saved to your downloads. This browser is slow with clips here, so check that your clip moves in the file. If it stands still, record in Chrome on a computer.' : mp4 ? 'Saved to your downloads.' : 'Saved to your downloads as a WebM file. If an app does not take it, record in Chrome on a computer, which saves MP4.');
    if (document.activeElement === document.body) $('record').focus();
  };
  setPlaying(true); player.draw(0); recorder.start(); say('Recording in real time. Keep this tab in front.');
};

// A share link wins over saved work, and saved work wins over the first example.
addEventListener('hashchange', () => { if (hasLink(location.hash)) location.reload(); });
$('back').hidden = !before;
async function start() {
  let bad = '';
  for (const [name, file] of await box.all()) { if (file.type.startsWith('audio/')) addTake(name, file); else clips.set(name, { file, url: URL.createObjectURL(file) }); boxed.set(name, true); }
  if (hasLink(location.hash)) {
    try {
      const d = readLink(location.hash);
      shared = true;
      await show(Array.isArray(d?.scenes) ? pretty(d) : JSON.stringify(d, null, 2));
      if (stored.now?.edited) toast('This is a shared video. Your own is still saved.', 'Open mine', () => { const { text } = stored.now; stored.now = null; replace(text, true); });
      return;
    } catch { shared = false; bad = location.hash.startsWith('#v=') ? 'This link has a mistake in it, or a part is missing. Ask your AI for the JSON, and paste that in the JSON tab.' : stored.now ? 'This share link does not work, so your own video is open. Ask for the link again.' : 'This share link does not work. Ask for it again, or pick a video here.'; }
  }
  if (stored.now) {
    edited = stored.now.edited === true; json.value = stored.now.text; readBox(); if (!doc) view = 'json';
    await show(stored.now.text);
    if (edited) $('kept').textContent = 'Saved in this browser';
  } else if (!json.value) openGallery();            // on a slow computer a template may already be open by now
  if (bad && picking()) $('gnote').textContent = bad; else if (bad) say(bad, true);
}
requestAnimationFrame(now => { last = now; loop(now); });
start().catch(e => say(e.message, true));
