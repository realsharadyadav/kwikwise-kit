// The playground's scene cards and scene picker. What the fields are comes from forms.js; this file only draws them.
import { createPlayer, loadPhotos } from './player.js';
import { SIZES, sizeOf } from './script.js';
import { addItem, complaint, formOf, fromInput, nameOf, narrow, put, readyScene, removeItem, summary, toInput, types, widen } from './forms.js';

let ids = 0;
/** el('button', { class: 'x', onclick }, 'text', child…) */
export function el(tag, attrs = {}, ...inside) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) node[k] = v; else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...inside.filter(x => x !== undefined && x !== null && x !== false));
  return node;
}
const ICON = { up: 'M8 13V3M3.5 7.5 8 3l4.5 4.5', down: 'M8 3v10M3.5 8.5 8 13l4.5-4.5', copy: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3', delete: 'M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.7 9h6.6l.7-9' };
function icon(name) {
  const box = el('span', { class: 'icon', 'aria-hidden': 'true' });
  box.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[name]}"/></svg>`;
  return box;
}

/**
 * The list of cards. `on` is how it talks to the page:
 * doc() the script, edited() after a field changes, moved(i) after scenes change place (i is the one to show),
 * picked(i) when a card opens, removed(scene, i), choose(i, 'photo' or 'clip'), auto(i) seconds a scene gets by itself,
 * voice(i) is its take '' (none), 'here' or 'missing', and speak(i, 'record' | 'play' | 'remove') acts on it.
 */
export function createCards(list, on) {
  let open = -1, checks = [];
  const scenes = () => on.doc()?.scenes ?? [];
  const cards = () => [...list.children];
  const recheck = () => { for (const c of checks) c(); };
  const touched = () => { label(open); on.edited(); recheck(); };

  function label(i) {
    const s = scenes()[i], card = cards()[i];
    if (!card) return;
    card.querySelector('.kind').textContent = nameOf(s?.type);
    card.querySelector('.main').textContent = (s && summary(s)) || '';
  }

  /** One labelled input. `read` gives the value now, `write` stores a new one. */
  function control(f, read, write, { name = f.label, quiet = false, form, owner } = {}) {
    const id = `f${++ids}`, hint = f.hint && el('small', { id: `${id}h` }, f.hint), wrong = el('small', { class: 'wrong', id: `${id}e` });
    const about = { id, 'aria-describedby': `${hint ? `${id}h ` : ''}${id}e` };
    const change = e => { write(fromInput(f, f.kind === 'yesno' ? e.target.checked : e.target.value)); touched(); };
    let input;
    if (f.kind === 'yesno') input = el('input', { ...about, type: 'checkbox', onchange: change });
    else if (f.kind === 'choice' || f.kind === 'pick') {
      input = el('select', { ...about, onchange: change });
      const fill = () => {
        const options = f.kind === 'choice' ? f.options : (Array.isArray(owner[f.list]) ? owner[f.list] : []).map((t, i) => ({ value: i + 1, label: `${i + 1}: ${[t].flat()[0]}` }));
        const now = String(read() ?? '');
        input.replaceChildren(...(f.required && options.some(o => String(o.value) === now) ? [] : [new Option(f.required ? 'Choose one' : f.unset, '')]), ...options.map(o => new Option(o.label, o.value)));
        input.value = options.some(o => String(o.value) === now) ? now : '';
      };
      fill();
      if (f.kind === 'pick') checks.push(fill);
    } else if (f.long || f.kind === 'lines' || f.kind === 'raw') input = el('textarea', { ...about, rows: f.long ? 2 : 5, class: f.long ? undefined : 'mono', spellcheck: f.long ? undefined : 'false', oninput: change });
    else if (f.kind === 'number') input = el('input', { ...about, type: 'number', step: f.step ?? 'any', min: f.min, max: f.max, inputmode: 'decimal', oninput: change });
    else input = el('input', { ...about, type: 'text', autocomplete: 'off', oninput: change });

    const file = f.kind === 'photo' || f.kind === 'clip', packed = file && String(read()).startsWith('data:');
    if (f.kind === 'yesno') input.checked = read() === true;
    else if (packed) input.placeholder = `This ${f.kind} is inside the script`;
    else if (input.tagName !== 'SELECT') input.value = toInput(f, read());
    if (f.key === 'sec') checks.push(() => { const s = on.auto(open); input.placeholder = s ? `Automatic: ${s.toFixed(1)}` : 'Automatic'; });
    checks.push(() => { const text = complaint(f, read()); wrong.textContent = text; if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); });

    const title = el('label', { for: id, class: quiet && 'sr' }, name);
    if (f.kind === 'yesno') return el('div', { class: 'field yes' }, input, title, hint, wrong);
    if (file) return el('div', { class: 'field' }, title, el('div', { class: 'row' }, el('button', { type: 'button', class: 'pickphoto', onclick: () => on.choose(open, f.kind) }, `Choose ${f.kind}`), input), hint, wrong);
    return el('div', { class: `field${['number', 'choice', 'pick'].includes(f.kind) ? ' short' : ''}` }, title, input, hint, wrong);
  }

  /** The inputs of an object. `owner` is the object itself, `save` runs after each change to it. */
  const inputs = (form, owner, save = () => {}) => form.map(f => {
    const write = v => { put(owner, f.key, v); save(); };
    if (f.kind === 'group') {
      const inner = widen(f, owner[f.key]);
      return el('fieldset', { class: 'group' }, el('legend', {}, f.label), ...inputs(f.fields, inner, () => write(narrow(f, inner))));
    }
    return f.kind === 'list' ? listField(f, owner, save, form) : control(f, () => owner[f.key], write, { form, owner });
  });

  const lessButton = (f, name, off, run) => el('button', { type: 'button', class: 'less', 'aria-label': `Remove ${name.toLowerCase()}`, title: 'Remove', disabled: off, onclick: run }, '×');
  /** One row of a table: a small input under each column. */
  function cellsRow(f, owner, values, i, name, form, save, remember, again) {
    const columns = owner[f.item.list] ?? [], row = Array.isArray(values[i]) ? values[i] : [];
    return el('div', { class: 'entry', role: 'group', 'aria-label': name },
      el('div', { class: 'cells' }, ...columns.map((c, n) => {
        const input = el('input', { type: 'text', autocomplete: 'off', 'aria-label': `${name}, ${c || `column ${n + 1}`}`, placeholder: c, oninput: e => { row[n] = e.target.value; values[i] = row; save(); touched(); } });
        input.value = String(row[n] ?? '');
        return input;
      })),
      lessButton(f, name, f.required && values.length <= f.min, () => { remember(); removeItem(f, owner, i, form); again(b => (b.querySelectorAll('.less:not(:disabled)')[Math.min(i, values.length - 1)] ?? b.querySelector('.more')).focus()); }));
  }

  function listField(f, owner, save, form) {
    const box = el('fieldset', { class: 'list', 'data-list': f.key }), values = Array.isArray(owner[f.key]) ? owner[f.key] : [];
    const again = focus => { save(); touched(); draw(); focus(list.querySelectorAll(`[data-list="${f.key}"]`)[place]); };
    let place = 0;                                                       // which of the card's lists with this name this is
    const remember = () => { place = [...list.querySelectorAll(`[data-list="${f.key}"]`)].indexOf(box); };
    box.append(el('legend', {}, f.label), ...values.map((v, i) => {
      const name = `${f.one[0].toUpperCase()}${f.one.slice(1)} ${i + 1}`, set = x => { values[i] = x; save(); };
      const inner = f.item.kind === 'group' && widen(f.item, v);
      if (f.item.kind === 'cells') return cellsRow(f, owner, values, i, name, form, save, remember, again);
      return el('div', { class: `entry${inner ? ' big' : ''}`, role: inner ? 'group' : undefined, 'aria-label': inner ? name : undefined },
        ...(inner ? inputs(f.item.fields, inner, () => set(narrow(f.item, inner))) : [control(f.item, () => values[i], set, { name, quiet: true })]),
        lessButton(f, name, f.required && values.length <= f.min, () => { remember(); removeItem(f, owner, i, form); again(b => (b.querySelectorAll('.less:not(:disabled)')[Math.min(i, values.length - 1)] ?? b.querySelector('.more')).focus()); }));
    }));
    const full = values.length >= f.max;
    box.append(el('button', { type: 'button', class: 'more', disabled: full,
      onclick: () => { remember(); addItem(f, owner, form); again(b => { const entry = [...b.querySelectorAll('.entry')].at(-1); const x = entry.querySelector('input,textarea') ?? entry.querySelector('select'); x.focus(); x.select?.(); }); } }, full ? `${f.max} is the most` : `+ Add ${f.one}`));
    return box;
  }

  /** The voice of a scene: record, play, remove. */
  function voiceRow(i) {
    const has = on.voice(i), button = (what, text) => el('button', { type: 'button', 'data-voice': what, onclick: () => { on.speak(i, what); if (what === 'remove') { draw(); list.querySelector('[data-voice=record]')?.focus(); } } }, text);
    return el('div', { class: 'field voice', role: 'group', 'aria-label': 'Your voice' }, el('span', {}, 'Your voice'),
      el('div', { class: 'row' }, button('record', has === 'here' ? 'Record again' : 'Record voice'), has === 'here' && button('play', 'Play'), has && button('remove', 'Remove voice')),
      el('small', { class: has === 'missing' ? 'wrong' : undefined }, has === 'missing' ? 'This scene has a voice, but it is not in this browser. Record it again, or remove it.' : has ? 'The scene is as long as your recording.' : 'Read the caption line yourself. The scene then lasts as long as you speak.'));
  }

  /** Fill the open card's form. */
  function draw() {
    checks = [];
    cards().forEach((card, i) => {
      const body = card.querySelector('.body'), is = i === open, s = scenes()[i];
      card.classList.toggle('on', is); body.hidden = !is;
      card.querySelector('.open').setAttribute('aria-expanded', String(is));
      if (!is) { body.replaceChildren(); return; }
      const form = formOf(s?.type);
      body.replaceChildren(...(form.length ? [...inputs(form, s), voiceRow(i)] : [el('p', {}, 'This scene has a type the kit does not know. Fix it in the JSON tab, or delete it.')]));
    });
    recheck();
  }

  function tool(name, i, text, run, disabled = false) {
    return el('button', { type: 'button', 'data-do': name, disabled, title: text, 'aria-label': `${text} scene ${i + 1}`, onclick: run }, icon(name), el('span', {}, text));
  }
  const focusTool = (i, name) => { const all = cards()[i]; const b = all?.querySelector(`[data-do="${name}"]`); (b && !b.disabled ? b : all?.querySelector('.open'))?.focus(); };

  function render() {
    if (open >= scenes().length) open = -1;
    list.replaceChildren(...scenes().map((s, i) => {
      const last = scenes().length - 1, move = (by, name) => () => { const to = on.move(i, by); if (open === i) open = to; else if (open === to) open = i; on.moved(open); render(); focusTool(to, name); };
      return el('li', { class: 'card' },
        el('div', { class: 'top' },
          el('button', { type: 'button', class: 'open', 'aria-expanded': 'false', 'aria-controls': `scene${i}`, onclick: () => (open === i ? close() : show(i)) },
            el('span', { class: 'n' }, String(i + 1)), el('span', { class: 'words' }, el('span', { class: 'kind' }), el('span', { class: 'main' }))),
          el('div', { class: 'tools' },
            tool('up', i, 'Move up', move(-1, 'up'), i === 0), tool('down', i, 'Move down', move(1, 'down'), i === last),
            tool('copy', i, 'Copy', () => { scenes().splice(i + 1, 0, structuredClone(s)); open = i + 1; render(); on.moved(open); focusTool(open, 'copy'); }),
            tool('delete', i, 'Delete', () => { scenes().splice(i, 1); if (open === i) open = -1; else if (open > i) open--; render(); on.moved(open); on.removed(s, i); }))),
        el('div', { class: 'body', id: `scene${i}`, hidden: true }));
    }));
    scenes().forEach((_, i) => label(i));
    draw();
  }
  function close() { open = -1; draw(); }
  function show(i, { focus = false } = {}) {
    open = i; draw(); on.picked(i);
    const card = cards()[i];
    if (!card) return;
    if (focus) {
      const first = matchMedia('(pointer:fine)').matches && card.querySelector('.body .pickphoto,.body input[type=text],.body textarea');
      (first || card.querySelector('.open')).focus({ preventScroll: true }); if (first) first.select?.();
    }
    const y = card.getBoundingClientRect().top;
    if (y < (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) || y > innerHeight * 0.5) card.scrollIntoView({ block: 'start' });
  }
  return { render, show, close, recheck, get open() { return open; }, focus: i => (cards()[i] ?? cards().at(-1))?.querySelector('.open').focus(),
    /** Point at the scene the preview is playing. */
    mark(i) { cards().forEach((c, n) => c.classList.toggle('now', n === i)); } };
}

/** Where a scene looks finished, in seconds from its start: a good moment to rest the preview. */
export const restOf = s => Math.max(s.len * 0.5, s.len - (s.shatter ? 0.78 : 0.35));

const shape = doc => (Object.hasOwn(SIZES, doc.size) ? doc.size : '9:16');
/** The "+ Add scene" window: a picture per scene type, drawn by the engine in the script's own look. */
export function createPicker(dialog, { doc, photoUrl, add }) {
  const grid = dialog.querySelector('.grid');
  let turn = 0;
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => { if (dialog.open) return; turn++; grid.replaceChildren(); };      // the event comes late: the window may be open again
  async function thumb(canvas, button, type, mine) {
    const scene = readyScene(type), { look, accent, size } = doc(), clips = new Map();
    if (type === 'photo') scene.src = 'hills.svg';
    if (type === 'clip') { const img = new Image(); img.src = photoUrl('hills.svg'); await img.decode().then(() => clips.set(0, img), () => {}); }
    let player;
    for (const head of [{ size, look, accent }, { size: shape(doc()) }]) {        // a broken look or colour must not empty the picker
      const script = JSON.parse(JSON.stringify({ ...head, scenes: [scene] }));
      try { player = createPlayer(canvas, script, { clips, photos: await loadPhotos(script, photoUrl) }); break; } catch { /* next */ }
    }
    if (!player || mine !== turn) return;
    const rest = restOf(player.scenes[0]);
    let run = 0;
    player.draw(rest);
    const play = () => { const me = ++run, from = performance.now(); const step = now => { if (me !== run || mine !== turn) return; const t = Math.max(0, now - from) / 1000; player.draw(Math.min(t, rest)); if (t < rest) requestAnimationFrame(step); }; requestAnimationFrame(step); };
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    button.onpointerenter = play; button.onfocus = play;
    button.onpointerleave = button.onblur = () => { run++; player.draw(rest); };
  }
  return async function open() {
    const mine = ++turn, waiting = [], [w, h] = sizeOf(doc());
    grid.dataset.shape = shape(doc());
    grid.replaceChildren(...types().map(type => {
      const canvas = el('canvas', { width: w / 5, height: h / 5, 'aria-hidden': 'true' }), button = el('button', { type: 'button', 'data-type': type, onclick: () => { dialog.close(); add(type); } }, canvas, el('span', {}, nameOf(type)));
      waiting.push([canvas, button, type]);
      return button;
    }));
    dialog.showModal();
    for (const [canvas, button, type] of waiting) {
      await new Promise(requestAnimationFrame);                            // one at a time, so the window opens at once
      if (mine !== turn) return;
      await thumb(canvas, button, type, mine);
    }
  };
}
