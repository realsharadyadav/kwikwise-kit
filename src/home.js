// The first page: three ways on the left, the videos on a turning wheel in the middle, the controls of the chosen way on the right.
import { createPlayer, loadPhotos } from './player.js';
import { restOf } from './editor.js';

const STEP = 5.4, ROUND = 3.8;                                     // degrees between two cards on the wheel, and its radius in card heights
/** `names` are the videos on the wheel: [{ name, title, scene, at }]. `load(name)` gives a script, `pick(name)` opens it, `seen()` says if the page is showing. */
export function createHome({ $, names, load, photoUrl, pick, seen }) {
  const wheel = $('wheel'), film = $('film'), dial = $('dial'), knob = $('knob'), calm = matchMedia('(prefers-reduced-motion:reduce)'), many = names.length;
  let at = 0, place = 0, from = 0, last = 0, held = false;
  dial.max = many - 1;
  const near = i => { const d = ((i - place) % many + many) % many; return d > many / 2 ? d - many : d; };      // steps from the top, the short way round
  const cards = names.map(({ name, scene, at: part }, i) => {
    const canvas = document.createElement('canvas'), card = { canvas, player: null, asked: false };
    canvas.width = 360; canvas.height = 640; canvas.onclick = () => turn(i, true); wheel.append(canvas);
    card.ready = async () => {
      if (card.asked) return;
      card.asked = true;
      try { const script = await load(name); card.player = createPlayer(canvas, script, { photos: await loadPhotos(script, photoUrl) }); card.rest(); } catch { card.asked = false; }
    };
    card.rest = () => { const s = card.player?.scenes[(scene || 1) - 1]; if (s) { card.player.draw(s.t0 + (part ? s.len * part : restOf(s))); canvas.classList.add('drawn'); if (at === i) tell(); } };
    return card;
  });
  function tell() { const { player } = cards[at]; if (player) $('dialsec').textContent = `${Math.round(player.dur)} s`; }

  function turn(to, byHand = false) {
    cards[at].rest(); held ||= byHand; at = (to + many) % many; from = performance.now() + 500; tell();
    for (const d of [0, 1, -1, 2, -2, 3, -3]) cards[(at + d + many) % many].ready();
    const mid = Math.PI * (0.86 - 0.72 * at / (many - 1)), point = a => `${(280 + 270 * Math.cos(a)).toFixed(1)} ${(8 + 112 * Math.sin(a)).toFixed(1)}`;
    knob.setAttribute('d', `M${point(mid + 0.1)} A270 112 0 0 0 ${point(mid - 0.1)}`);      // it lies on the lower half of an ellipse
    dial.value = at; dial.setAttribute('aria-valuetext', names[at].title); $('dialname').textContent = names[at].title; film.setAttribute('aria-label', `Open ${names[at].title}`);
    if (calm.matches) { place = at; lay(); }
  }
  function lay() {
    const high = wheel.clientHeight, room = wheel.parentElement.clientWidth / 2 + (innerWidth < 800 ? -6 : 8);
    cards.forEach(({ canvas }, i) => {
      const d = near(i), far = Math.abs(d), turned = d * STEP * Math.PI / 180, x = Math.sin(turned) * ROUND * high, y = (1 - Math.cos(turned)) * ROUND * high, size = 1 - Math.min(far, 1) * 0.2 - Math.max(0, far - 1) * 0.1;
      const spare = far > 4 ? 0 : (room - Math.abs(x) - high * size * 0.34) / 24;           // a card that does not fit in the column fades out
      const gone = far > 0.5 && spare <= 0;                            // and then lies behind the first, so it never widens the page
      canvas.style.transform = gone ? 'none' : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(d * STEP).toFixed(2)}deg) scale(${size.toFixed(3)})`;
      canvas.style.zIndex = 20 - Math.round(far * 4); canvas.style.opacity = far < 0.5 ? 1 : Math.max(0, Math.min(1, spare)).toFixed(2); canvas.style.visibility = gone ? 'hidden' : '';
    });
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!seen() || calm.matches) return;
    const left = near(at);
    if (left) { place = Math.abs(left) < 0.002 ? at : (place + left * (1 - Math.exp(-dt * 7)) + many) % many; lay(); }
    const { player } = cards[at], t = (now - from) / 1000;
    if (!player || t < 0) return;
    if (t >= player.dur && !held) turn(at + 1); else player.draw(t % player.dur);
  }
  dial.oninput = () => turn(Number(dial.value), true);
  film.onclick = () => pick(names[at].name);

  /** Show the controls of one way: claude, any or hand. */
  function way(name) {
    for (const b of document.querySelectorAll('[data-way]')) { const on = b.dataset.way === name; b.setAttribute('aria-pressed', String(on)); $(`pane-${b.dataset.way}`).hidden = !on; }
    $('about').hidden = name === 'hand'; $('waynote').textContent = '';
  }
  for (const b of document.querySelectorAll('[data-way]')) b.onclick = () => way(b.dataset.way);
  new ResizeObserver(lay).observe(wheel.parentElement);
  way('claude'); turn(0); lay(); requestAnimationFrame(frame);
  return { way };
}
