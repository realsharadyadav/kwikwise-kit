// The template gallery. Names are in the page itself; a picture is drawn by the engine when its tile comes into view.
import { createPlayer, loadPhotos } from './player.js';
import { restOf } from './editor.js';

/** `load(name)` gives a template's script, `photoUrl(src)` the address of its pictures, `pick(name)` opens one. */
export function createGallery(root, { load, photoUrl, pick }) {
  const waiting = new Set();
  let busy = false, run = 0;
  const player = async (canvas, script) => createPlayer(canvas, script, { photos: await loadPhotos(script, photoUrl) });

  /** Draw the scene that shows best what the template is for. */
  async function still(tile) {
    const canvas = tile.querySelector('canvas'), script = await load(tile.dataset.template), { scenes, ...head } = script;
    const one = await player(canvas, { ...head, scenes: [scenes[(tile.dataset.scene ?? 1) - 1]] });
    one.draw(tile.dataset.at ? one.dur * tile.dataset.at : restOf(one.scenes[0])); canvas.classList.add('drawn');
  }
  async function work() {
    if (busy) return;
    busy = true;
    for (const tile of waiting) {                                         // one picture per frame, so the page never stops scrolling
      waiting.delete(tile);
      await new Promise(requestAnimationFrame);
      await still(tile).catch(() => eye.observe(tile));                   // no network: try again when it is seen next
    }
    busy = false;
  }
  const eye = new IntersectionObserver(seen => { for (const { target, isIntersecting } of seen) if (isIntersecting) { eye.unobserve(target); waiting.add(target); } work(); }, { rootMargin: '80px' });

  /** With a mouse or the keyboard on it, a tile plays its whole video. */
  async function play(tile) {
    const mine = ++run, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    await new Promise(ok => setTimeout(ok, 160));                         // passing over a tile is not asking for it
    if (mine !== run || calm) return;
    const film = await player(tile.querySelector('canvas'), await load(tile.dataset.template)).catch(() => null), from = performance.now();
    const step = now => { if (mine !== run || !film) return; film.draw(Math.max(0, now - from) / 1000 % film.dur); requestAnimationFrame(step); };
    step(from);
  }
  function rest(tile) { run++; waiting.add(tile); work(); }

  for (const tile of root.querySelectorAll('[data-template]')) {
    tile.onclick = () => { run++; pick(tile.dataset.template); };
    if (!tile.querySelector('canvas')) continue;
    eye.observe(tile);
    tile.onpointerenter = e => { if (e.pointerType === 'mouse') play(tile); };
    tile.onpointerleave = e => { if (e.pointerType === 'mouse') rest(tile); };
    tile.onfocus = () => { if (tile.matches(':focus-visible')) play(tile); };
    tile.onblur = () => rest(tile);
  }
  return { stop() { run++; } };
}
