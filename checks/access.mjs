// The whole way by keyboard, names for every control, contrast in both modes, a page that fits every screen, and less motion for those who ask for it.
// The names come from the browser's accessibility tree (Chrome and Edge). No screen reader was used.
import { readyScene, types } from '../src/forms.js';

const CONTROLS = new Set(['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'slider', 'spinbutton', 'tab', 'switch', 'dialog', 'ColorWell', 'DisclosureTriangle', 'image']);
/** Runs in the page: what sticks out to the side, has its words cut, lies on something else, or is too small for a finger. */
function misfits() {
  const out = [], wide = document.documentElement.clientWidth, top = document.querySelector('dialog[open]') ?? document.body, name = e => e.id || e.dataset.do || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) || e.className || e.tagName;
  for (const e of [document.documentElement, top]) if (e.scrollWidth > e.clientWidth) out.push(`${e.tagName} scrolls sideways: ${e.scrollWidth} in ${e.clientWidth}`);
  for (const e of document.querySelectorAll('.stage,#gallery,#strip,#drawer,#sheet')) if (e.offsetWidth && e.scrollWidth > e.clientWidth + 1) out.push(`something in ${e.id || e.className} is wider than it: ${e.scrollWidth} in ${e.clientWidth}`);
  const seen = [...top.querySelectorAll('*')].filter(e => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr,.calm,svg,option,#cards') && e.getBoundingClientRect().width);
  for (const e of seen) { const { left, right } = e.getBoundingClientRect(); if (left < -0.5 || right > wide + 0.5) out.push(`${name(e)} sticks out`); }
  const taps = seen.filter(e => e.matches('button,select,textarea,summary,header a,.set label,.field.yes label,input:not([type=radio],[type=checkbox])'));
  for (const e of taps) {
    const { width, height } = e.getBoundingClientRect();
    if (width < 43.5 || height < 43.5) out.push(`${name(e)} is small: ${width.toFixed()}x${height.toFixed()}`);
    if (e.matches('button,summary,a,label') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.push(`the words of ${name(e)} are cut`);
  }
  const layer = e => e.closest('.stage,#dock,#toast,.dhead');                 // these stay in place while the rest scrolls under them
  taps.forEach((a, i) => { const p = a.getBoundingClientRect(); for (const b of taps.slice(i + 1)) { const q = b.getBoundingClientRect(); if (layer(a) === layer(b) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${name(a)} lies on ${name(b)}`); } });
  const stage = document.querySelector('.stage'); if (stage.offsetHeight > innerHeight) out.push(`the preview is taller than the screen: ${stage.offsetHeight}`);
  return [...new Set(out)];
}
const SIZES = [[320, 640], [375, 812], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [568, 320], [667, 375], [932, 430]];
const LONG = { scenes: [{ type: 'title', text: 'Words that go on for a while, so that the card has to shorten them' }, { type: 'table', title: 'Side by side', columns: ['What', 'This', 'That'], rows: [['Price', 'Low', 'High'], ['Speed', 'Fast', 'Slow']], column: 2 }, { type: 'end', text: 'Bye' }] };

export default async function access(kit, { ok, note }) {
  const { ev, run, until, click, doc, key } = kit, tree = Boolean(kit.send);
  const at = () => ev(`(e => e === document.body ? 'the page itself' : e.id || e.dataset.template || e.dataset.type || e.dataset.do || e.className || (e.labels?.[0]?.textContent ?? e.tagName))(document.activeElement)`);
  const ring = () => ev(`getComputedStyle(document.activeElement).outlineStyle !== 'none' || document.activeElement.id === 'galleryh' || Boolean(document.activeElement.closest('.set label'))`);
  let dark = [];
  async function tabTo(test, what, max = 80, back = false) {
    const way = [await at()];
    for (let i = 0; i < max; i++) { await key('Tab', back); way.push(await at()); if (!(await ring())) dark.push(await at()); if (await ev(`(e => ${test})(document.activeElement)`)) { ok(true, `Tab reaches ${what}`); return; } }
    throw new Error(`Tab does not reach ${what}; the way was ${way.join(' > ')}`);
  }
  async function named(where) {
    if (!tree) return;
    await kit.send('Accessibility.enable'); const { nodes } = await kit.send('Accessibility.getFullAXTree');
    const seen = nodes.filter(n => !n.ignored && CONTROLS.has(n.role?.value)), none = seen.filter(n => !n.name?.value?.trim());
    ok(seen.length > 3 && !none.length, `${where}: all ${seen.length} controls have a name`, none.map(n => n.role.value));
  }
  /** Text and input edges against what is behind them. */
  async function contrast(where) {
    const weak = await ev(`(() => {
      const rgb = c => { const m = c.match(/[\\d.]+/g).map(Number); return { c: m.slice(0, 3), a: m[3] ?? 1 }; }, over = (t, b) => t.c.map((v, i) => v * t.a + b[i] * (1 - t.a));
      const light = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const back = e => { const on = []; for (; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b.a) on.push(b); if (b.a === 1) break; } return on.reverse().reduce((b, t) => over(t, b), [255, 255, 255]); };
      const out = [];
      for (const e of document.querySelectorAll('body *')) {
        if (!e.checkVisibility({ visibilityProperty: true }) || e.closest(':disabled,[inert],canvas,svg,option')) continue;
        const s = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || (e.matches('input,textarea,select') && !e.matches('[type=checkbox],[type=radio],[type=range],[type=color]'));
        if (own && !e.matches('option')) { const b = back(e), r = ratio(over(rgb(s.color), b), b), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && s.fontWeight >= 700); if (r < (big ? 3 : 4.5)) out.push([r.toFixed(2), e.textContent.trim().slice(0, 30) || e.id]); }
        if (e.matches('input:not([type=checkbox],[type=radio],[type=range],[type=file]),textarea,select')) { const r = ratio(rgb(s.borderTopColor).c, back(e.parentElement)); if (r < 3) out.push([r.toFixed(2), 'edge of ' + (e.id || e.labels?.[0]?.textContent || e.tagName)]); }
      }
      return out; })()`);
    ok(!weak.length, `${where}: enough contrast`, weak.slice(0, 8));
  }

  const mode = () => ev(`document.documentElement.dataset.theme`);
  /** Look at the page in light and in dark. */
  async function bothModes(where) { for (let i = 0; i < 2; i++) { await contrast(`${where}, ${await mode()}`); await run(`document.getElementById('theme').click()`); } }

  await kit.go(); await named('first page'); await bothModes('first page'); await run(`document.getElementById('way-hand').click()`); await until(`document.querySelectorAll('.tiles canvas.drawn').length > 2`); await named('templates'); await bothModes('templates');
  await tabTo(`e.dataset.template === 't-tips'`, 'a template'); await key('Enter');
  await until(`!document.documentElement.classList.contains('picking') && document.activeElement.closest('#cards,#sheet')`, 'focus in the first scene'); ok(true, `Enter opens it, and focus is in scene 1: ${await at()}`);
  const count = (await doc()).scenes.length;
  await tabTo(`e.id === 'addscene'`, '+ Add scene', 120, await ev(`!document.activeElement.matches('.open')`)); await key('Enter'); await until(`document.getElementById('picker').open`); await named('scene picker'); await bothModes('scene picker');
  await key('Escape'); await until(`!document.getElementById('picker').open`); ok(await at() === 'addscene', 'Escape closes the picker and focus is back on its button', await at());
  await key('Enter'); await until(`document.getElementById('picker').open`); await tabTo(`e.dataset.type === 'quote'`, 'the quote scene', 30); await key('Enter');
  await until(`JSON.parse(document.getElementById('json').value).scenes.length === ${count + 1} && document.activeElement.closest('#cards,#sheet')`, 'focus in the new scene'); ok(true, `the scene is added, and focus is in it: ${await at()}`);
  await tabTo(`e.dataset.do === 'delete'`, 'Delete of this scene', 12, await ev(`!document.activeElement.matches('.open')`)); await key('Enter'); await kit.nap(300); ok(await ev(`document.activeElement.textContent`) === 'Undo', 'after Delete, focus is on Undo', await at());
  await key('Enter'); await until(`JSON.parse(document.getElementById('json').value).scenes.length === ${count + 1}`); await kit.nap(200); ok(await ev(`Boolean(document.activeElement.closest('#cards,#sheet'))`), 'after Undo, focus is on the scene that came back', await at());
  await tabTo(`e.id === 'tab-scenes'`, 'the tabs', 60, await ev(`!document.activeElement.matches('.open')`)); for (const name of ['look', 'media']) { await key('ArrowRight'); await kit.nap(200); await named(`${name} tab`); await bothModes(`${name} tab`); await run(`document.getElementById('tab-${name}').focus()`); } await key('ArrowRight'); await kit.nap(200); ok(await at() === 'tab-json', 'an arrow changes the tab'); for (let i = 0; i < 8 && await at() !== 'json'; i++) await key('Tab'); const inside = await at() === 'json'; await key('Tab', true); ok(inside && await at() !== 'json', 'Tab gets out of the JSON box'); await named('JSON tab'); await bothModes('JSON tab');
  await run(`document.getElementById('tab-scenes').click(); document.getElementById('play').focus()`);
  await tabTo(`e.id === 'seek'`, 'the place slider', 3); await key('Home'); await kit.nap(150); await key('ArrowRight'); await key('ArrowRight'); await kit.nap(200); ok(await ev(`document.getElementById('time').textContent`) === '1.0 s', 'an arrow moves the preview by half a second', await ev(`document.getElementById('time').textContent`));
  ok(/^1 of \d+ seconds$/.test(await ev(`document.getElementById('seek').getAttribute('aria-valuetext')`)), 'and the place is said in seconds');
  ok(!dark.length, 'the focused control always has a visible ring', [...new Set(dark)]);

  // every form of every scene type
  await run(`document.getElementById('tab-json').click()`); await kit.paste({ scenes: types().map(readyScene) }); await run(`document.getElementById('tab-scenes').click()`);
  for (let i = 0; i < types().length; i++) { await run(`const c = document.querySelectorAll('#cards > li')[${i}]; c.querySelector('.open').click(); document.querySelector('#sheet details').open = true;`); if (tree) { await kit.nap(60); const { nodes } = await kit.send('Accessibility.getFullAXTree'), none = nodes.filter(n => !n.ignored && CONTROLS.has(n.role?.value) && !n.name?.value?.trim()); if (none.length) ok(false, `the ${types()[i]} form has a control without a name`, none.map(n => n.role.value)); } }
  ok(true, `the forms of ${types().length} scene types were opened`); await bothModes('a scene form');
  ok(await ev(`document.getElementById('status').getAttribute('role') === 'status' && document.getElementById('toast').getAttribute('role') === 'status' && document.querySelector('#booth .say').getAttribute('role') === 'status'`), 'messages are marked to be read aloud');

  // light and dark
  const was = await mode(), plain = await ev(`getComputedStyle(document.body).backgroundColor`); await click('#theme'); const now = await mode();
  ok(now !== was && await ev(`getComputedStyle(document.body).backgroundColor`) !== plain && await ev(`document.getElementById('theme').getAttribute('aria-checked')`) === String(now === 'dark'), `the switch goes from ${was} to ${now}`);
  await kit.nap(400); await kit.go(); ok(await mode() === now, 'and the choice is still there after a reload', await mode());
  if (tree) {
    const { identifier } = await kit.send('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver((_, eye) => { if (document.body) { window.kkFirst = document.documentElement.dataset.theme; eye.disconnect(); } }).observe(document, { childList: true, subtree: true });` });
    for (const system of ['light', 'dark']) {
      await kit.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: system }] });
      await kit.go(); ok(await ev('window.kkFirst') === now, `a ${now} choice is set before the page is drawn on a ${system} system`, await ev('window.kkFirst'));
      await run(`localStorage.removeItem('kwikwise-kit:theme')`); await kit.go(); ok(await ev('window.kkFirst') === system, `without a choice the page is ${system} like the system, from the start`, await ev('window.kkFirst'));
      await run(`localStorage.setItem('kwikwise-kit:theme', '${now}')`);
    }
    await kit.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); await kit.send('Emulation.setEmulatedMedia', { features: [] });
  }

  // every state on every screen
  await kit.go();
  for (const [w, h] of SIZES) {
    await kit.size(w, h); await kit.nap(100);
    const bad = [], look = async where => bad.push(...(await ev(`(${misfits})()`)).map(x => `${where}: ${x}`));
    await run(`document.getElementById('templates').click()`); await look('templates'); await run(`document.getElementById('unpick').click()`);
    for (const size of ['9:16', '1:1', '16:9']) { await kit.paste({ size, ...LONG }); await look(`scenes ${size}`); }
    await run(`document.querySelectorAll('#cards .open')[1].click()`); await run(`document.querySelector('#sheet details').open = true`); await look('table form'); for (const v of ['look', 'media', 'scenes']) { await run(`document.getElementById('tab-${v}').click()`); await look(`${v} tab`); }
    await run(`document.getElementById('addscene').click()`); await look('picker'); await run(`document.getElementById('picker').close()`);
    await run(`document.getElementById('speak').click()`); await look('voice window'); await run(`document.querySelector('#booth .done').click()`); await until(`!document.getElementById('booth').open`);
    await run(`document.querySelector('#sheet [data-do=delete]').click()`); await look('a deleted scene');
    await run(`document.getElementById('tab-json').click()`); await look('JSON tab'); await kit.paste('{ "scenes": [ oops'); await look('broken JSON');
    await run(`document.getElementById('tab-scenes').click()`); await look('broken JSON, Scenes tab'); if (w === 320) await bothModes('an error'); await kit.paste(LONG);
    ok(!bad.length, `${await ev('innerWidth')}x${await ev('innerHeight')}: nothing sticks out, is cut, overlaps or is too small to tap`, bad.slice(0, 12));
  }
  await kit.size(320, 640); await kit.paste({ scenes: types().map(readyScene) }); const tight = [];
  for (let i = 0; i < types().length; i++) { await run(`const c = document.querySelectorAll('#cards > li')[${i}]; c.querySelector('.open').click(); document.querySelector('#sheet details').open = true;`); tight.push(...(await ev(`(${misfits})()`)).map(x => `${types()[i]}: ${x}`)); }
  ok(!tight.length, 'every scene form fits the smallest screen', tight.slice(0, 12)); await kit.size(1280, 900);

  // recording by keyboard
  await kit.paste({ scenes: [{ type: 'title', text: 'Short', sec: 0.8 }] }); await run(`document.getElementById('record').focus()`); await key('Enter'); await until('kkFiles.length', 'the recording', 30_000); await kit.nap(200); ok(await at() === 'record', 'after recording, focus is back on Record', await at());

  if (tree) {
    await kit.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await run(`document.getElementById('templates').click()`); await until(`document.querySelectorAll('.tiles canvas.drawn').length > 2`);
    const moved = await ev(`(async () => { const b = document.querySelector('[data-template=t-quiz]'), c = b.querySelector('canvas'), was = c.toDataURL(); b.focus(); b.dispatchEvent(new PointerEvent('pointerenter')); await new Promise(r => setTimeout(r, 700)); return { moved: c.toDataURL() !== was, slow: [...document.querySelectorAll('*')].some(e => parseFloat(getComputedStyle(e).transitionDuration) > 0) }; })()`);
    ok(!moved.moved && !moved.slow, 'with reduced motion, template pictures stand still and nothing slides', moved);
  } else note('names and reduced motion were not checked in this browser');
}
