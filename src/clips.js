// Clips: video files in a script. Loading them, standing at an exact frame, playing in step with the preview, and keeping the files in the browser.
import { clipTime, problems, timeline } from './script.js';

let loaded = new Map();
/** A video element with its first frame ready, or an error in plain words. */
export function openClip(url) {
  const v = document.createElement('video');
  Object.assign(v, { crossOrigin: 'anonymous', muted: true, playsInline: true, preload: 'auto' });
  return new Promise((ok, no) => {
    const late = setTimeout(() => no(new Error('The clip took too long to load.')), 20_000);
    v.onloadeddata = () => { clearTimeout(late); if (v.videoWidth && Number.isFinite(v.duration)) ok(v); else no(new Error('There is no picture in this file.')); };
    v.onerror = () => { clearTimeout(late); no(new Error('This browser cannot play the clip. Choose an MP4 (H.264) file.')); };
    v.src = url;
  });
}

/** A video for every clip scene: Map of scene number → video. Each scene has its own, so the next one can stand ready. Clips that fail are left out. */
export async function loadClips(doc, resolve = src => src) {
  const found = new Map(), keep = new Map(), count = new Map();
  if (problems(doc).length) return found;
  await Promise.all(doc.scenes.map(async (s, i) => {
    if (s.type !== 'clip') return;
    const url = resolve(s.src), n = (count.get(url) ?? 0) + 1, key = `${n} ${url}`;
    count.set(url, n);
    const video = loaded.get(key) ?? openClip(url);
    keep.set(key, video);
    try { found.set(i, await video); } catch { keep.delete(key); }
  }));
  for (const [key, v] of loaded) if (!keep.has(key)) v.then(x => x.pause(), () => {});
  loaded = keep;
  return found;
}

const NUDGE = 0.0006;                                            // just past a frame's own start, so rounding never lands on the one before
const going = new WeakMap(), stands = new WeakMap();             // video → the seek under way { at, done }, and the time whose frame it shows
/** Resolves when the video shows the frame of second `time`. The seek alone is not enough: `seeked` can come before the new frame can be drawn. */
export function seekTo(v, time) {
  const at = Math.min(time + NUDGE, v.duration);
  if (going.get(v)?.at === at) return going.get(v).done;
  if (!v.seeking && v.paused && stands.get(v) === at) return Promise.resolve();
  const done = new Promise((ok, no) => {
    let sought = false, shown = !v.requestVideoFrameCallback;
    const late = setTimeout(() => { off(); no(new Error('The clip did not reach its frame.')); }, 15_000);
    const off = () => { clearTimeout(late); v.removeEventListener('seeked', here); v.removeEventListener('error', broke); if (going.get(v)?.done === done) going.delete(v); };
    const check = () => { if (sought && shown) { off(); stands.set(v, at); ok(); } };
    const here = () => { sought = true; check(); }, broke = () => { off(); no(new Error('The clip stopped loading.')); };
    v.addEventListener('seeked', here); v.addEventListener('error', broke);
    v.requestVideoFrameCallback?.(() => { shown = true; check(); });
    v.currentTime = v.currentTime === at ? Math.max(0, at - 1e-5) : at;            // Chrome skips a seek to where it is, and then no frame comes
  });
  going.set(v, { at, done });
  return done;
}
/** Put the clip of second t at its exact frame. Draw after this. */
export async function settle({ scenes, clips }, t) {
  const i = Math.max(0, scenes.findLastIndex(s => s.t0 <= t)), v = clips.get(i);
  if (v) await seekTo(v, clipTime(scenes[i], t - scenes[i].t0, v.duration));
}

/** Ask for every picture while a clip plays. The video is not on the page itself, and Chrome holds such a video still for a quarter of a second when nobody asks. */
const awake = new WeakSet();
function stayAwake(v) {
  if (awake.has(v) || !v.requestVideoFrameCallback) return;
  awake.add(v);
  v.requestVideoFrameCallback(() => { awake.delete(v); if (!v.paused) stayAwake(v); });
}
/** Keep the videos in step with the preview: call it after every change of t. `redraw` runs when a paused clip reaches its frame. */
export function follow({ scenes, clips }, t, playing, redraw) {
  const now = Math.max(0, scenes.findLastIndex(s => s.t0 <= t));
  for (const [i, v] of clips) {
    const s = scenes[i], want = clipTime(s, i === now ? t - s.t0 : 0, v.duration), off = want - v.currentTime;
    v.muted = s.sound !== true;
    const jump = () => seekTo(v, want).then(redraw, () => {});
    if (i === now && playing && want >= v.duration - 0.06 && !v.paused && !v.ended && Math.abs(off) < 0.5) { stayAwake(v); continue; }      // let it run out: a jump to the last picture would show nothing for a moment in Firefox
    if (i === now && playing && want < v.duration - 0.06) {
      stayAwake(v);
      if (v.paused) { if (Math.abs(off) > 0.3) jump(); stands.delete(v); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
      else if (!v.seeking && Math.abs(off) > 0.5) jump();                           // a jump can hold the picture for a second in Safari, so only when far away
      else {                                                                       // a small drift is closed by speed, which changes seldom: Safari also stops for a moment at each change
        const far = Math.abs(off), rate = far < 0.015 ? 1 : far > 0.1 ? (off > 0 ? 1.1 : 0.9) : v.playbackRate;
        if (rate !== v.playbackRate) v.playbackRate = rate;
      }
    } else {
      if (!v.paused) v.pause();
      if (!v.seeking && Math.abs(off + NUDGE) > 0.002) jump();
    }
  }
}

/** Seconds a scene needs to show a whole clip, inside what a scene may last. */
export const clipSeconds = (length, start = 0) => Math.max(0.5, Math.min(60, Math.floor((length - start) * 10) / 10));
/** What is wrong with a clip's start point, or ''. */
export function startProblem(doc, clips) {
  const { scenes } = timeline(doc);
  for (const [i, v] of clips) if ((scenes[i].start || 0) >= v.duration) return `Scene ${i + 1}: the clip is ${v.duration.toFixed(1)} s long, so it cannot start at ${scenes[i].start} s.`;
  return '';
}

/** Clip files kept in this browser (IndexedDB), by name. Every call resolves; `put` says whether the file was kept. */
export function clipBox(name = 'kwikwise-kit') {
  const ready = new Promise(ok => {
    try {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('clips');
      r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  const run = async (mode, work) => {
    const db = await ready;
    if (!db) return undefined;
    return new Promise(ok => {
      try { const tx = db.transaction('clips', mode), r = work(tx.objectStore('clips')); tx.oncomplete = () => ok(r.result ?? true); tx.onerror = tx.onabort = () => ok(undefined); } catch { ok(undefined); }
    });
  };
  return {
    async all() { const names = await run('readonly', s => s.getAllKeys()); const out = new Map(); for (const n of Array.isArray(names) ? names : []) { const f = await run('readonly', s => s.get(n)); if (f instanceof Blob) out.set(n, f); } return out; },
    put: async (n, file) => (await run('readwrite', s => s.put(file, n))) !== undefined,
    drop: n => run('readwrite', s => s.delete(n)),
  };
}
