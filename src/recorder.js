// The "Record my voice" window: one scene at a time, its line in large letters. This file only handles the window; the page stores the takes.
import { nameOf, put } from './forms.js';
import { makeTake, micProblem, openMic } from './voice.js';

const LONGEST = 59;                                                // a scene lasts 60 seconds at most
/**
 * `on` is how it talks to the page: scenes(), context() the AudioContext, edited() after a line is typed, has(scene) whether its take is here,
 * save(scene, take), remove(scene), play(scene) → promise that ends with the sound, hush() stops it, at(i) when a scene comes up, closed(i).
 */
export function createRecorder(dialog, on) {
  const $ = name => dialog.querySelector(`.${name}`), BUTTONS = ['prev', 'rec', 'again', 'listen', 'remove', 'next'];
  let i = 0, mic = null, take = null, mode = 'idle', since = 0, visit = 0, run = 0, typing = false, heard = 0;      // mode: idle, opening, recording, playing
  const saving = new Set();
  const scene = () => on.scenes()[i], tell = (text, bad = false) => { $('say').textContent = text; $('say').classList.toggle('wrong', bad); };

  function draw() {
    const all = on.scenes(), s = scene(), rec = mode === 'recording', done = on.has(s), last = i === all.length - 1, had = document.activeElement;
    $('where').textContent = `Scene ${i + 1} of ${all.length} · ${nameOf(s?.type)}`;
    $('count').textContent = `${all.filter(on.has).length} of ${all.length} recorded`;
    const line = typeof s?.say === 'string' ? s.say.trim() : '';
    $('line').hidden = typing || !line; $('line').textContent = line;
    $('type').hidden = !typing && Boolean(line); $('change').hidden = typing || !line || rec;
    $('light').classList.toggle('on', rec);
    $('rec').textContent = rec ? 'Stop' : mode === 'opening' ? 'Opening…' : 'Record'; $('rec').hidden = done && !rec; $('rec').disabled = mode === 'opening';
    $('again').hidden = !(rec || done); $('again').disabled = mode === 'opening';
    $('listen').hidden = rec || !done; $('listen').textContent = mode === 'playing' ? 'Stop' : 'Listen'; $('remove').hidden = rec || !done;
    $('prev').disabled = i === 0 || rec || mode === 'opening'; $('next').disabled = last || mode === 'opening';
    $('next').classList.toggle('main', done && !rec && !last);
    if (BUTTONS.some(b => $(b) === had) && (had.hidden || had.disabled)) [$('rec'), $('next'), $('again')].find(b => !b.hidden && !b.disabled)?.focus();       // the keyboard never loses its place
  }
  function go(to) {
    on.hush(); i = to; typing = false; if (mode === 'playing') mode = 'idle';
    $('type').querySelector('textarea').value = typeof scene()?.say === 'string' ? scene().say : '';
    draw(); on.at(i);
  }
  function begin() { on.hush(); take = mic.take(); since = performance.now(); heard = 0; mode = 'recording'; tell('Recording. Read the line, then press Next or Stop.'); draw(); tick(++run); }
  function tick(mine) {
    if (mine !== run) return;                                      // a newer take has its own
    if (mode !== 'recording' || !mic) { $('bar').style.width = '0'; return; }
    const now = (performance.now() - since) / 1000, loud = mic.level();
    heard = Math.max(heard, loud); $('bar').style.width = `${loud * 100}%`; $('clock').textContent = `${now.toFixed(1)} s`;
    if (now >= LONGEST) { finish(); tell('Stopped: a scene lasts 60 seconds at most. The take is saved.'); return; }
    if (now > 4 && now < 4.1 && heard < 0.01) tell('Nothing is heard yet. Is the right microphone on?');
    requestAnimationFrame(() => tick(mine));
  }
  async function record() {
    if (mode === 'opening') return;
    on.hush(); const mine = visit;
    if (!mic) {
      mode = 'opening'; tell('Your browser asks if this page may use the microphone. Press Allow.'); draw();
      let got;
      try { got = await openMic(on.context(), lost); } catch (e) { if (mine === visit) { mode = 'idle'; tell(micProblem(e), true); draw(); } return; }
      if (mine !== visit) { got.close(); return; }                 // the window closed while the browser was asking
      mic = got;
    }
    begin();
  }
  /** Stop, and keep what was said for the scene that was open. */
  function finish() {
    if (mode !== 'recording') return;
    const s = scene(), n = i + 1, done = take.finish(); take = null; mode = 'idle'; $('clock').textContent = '';
    tell('Saving the take…'); draw();
    const job = done.then(makeTake).then(cut => {
      if (!cut) { tell(`Nothing was heard in scene ${n}. Check the microphone and record it again.`, true); return; }
      on.save(s, cut);
      if (mode === 'recording') return;
      tell(s.say ? `Scene ${n} is saved: ${cut.sec.toFixed(1)} s. Listen to it, do it again, or go on.` : `Scene ${n} is saved. To show captions, type what you said.`);
    }).catch(() => tell(`The take of scene ${n} could not be read. Record it again.`, true)).finally(() => { saving.delete(job); if (dialog.open) draw(); });
    saving.add(job);
  }
  function drop() { take?.drop(); take = null; mode = 'idle'; $('clock').textContent = ''; }
  function lost() { finish(); mic?.close(); mic = null; tell('The microphone went away. What you said so far is saved.', true); }

  $('rec').onclick = () => (mode === 'recording' ? finish() : record());
  $('again').onclick = () => { if (mode === 'recording') { drop(); begin(); } else record(); };
  $('next').onclick = () => { const go_on = mode === 'recording'; if (go_on) finish(); else tell(''); go(i + 1); if (go_on) begin(); };
  $('prev').onclick = () => { tell(''); go(i - 1); };
  $('listen').onclick = async () => {
    if (mode === 'playing') { on.hush(); return; }
    mode = 'playing'; draw(); await on.play(scene()); if (mode === 'playing') { mode = 'idle'; if (dialog.open) draw(); }
  };
  $('remove').onclick = () => { on.hush(); on.remove(scene()); tell('Removed.'); draw(); $('rec').focus(); };
  $('change').onclick = () => { typing = true; draw(); $('type').querySelector('textarea').focus(); };
  $('type').querySelector('textarea').oninput = e => { typing = true; put(scene(), 'say', e.target.value.trim() ? e.target.value : undefined); on.edited(); };
  $('done').onclick = async () => { finish(); await Promise.all(saving); dialog.close(); };
  dialog.oncancel = e => { if (mode === 'recording') { e.preventDefault(); drop(); tell('Stopped. That take was thrown away.'); draw(); } };      // Escape
  dialog.onclose = () => { visit++; drop(); on.hush(); mic?.close(); mic = null; on.closed(i); };
  return {
    open(at = 0) { mode = 'idle'; tell(''); $('clock').textContent = ''; dialog.showModal(); go(at); ($('rec').hidden ? $('again') : $('rec')).focus(); },
  };
}
