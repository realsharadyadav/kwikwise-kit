// The whole way by keyboard, names for every control, contrast, and less motion for those who ask for it.
// The names come from the browser's accessibility tree (Chrome and Edge). No screen reader was used.
import { readyScene, types } from '../src/forms.js';

const CONTROLS = new Set(['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'slider', 'spinbutton', 'tab', 'dialog', 'ColorWell', 'DisclosureTriangle', 'image']);
export default async function access(kit, { ok, note }) {
  const { ev, run, until, doc, key } = kit, tree = Boolean(kit.send);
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
      const back = e => { const on = []; for (; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b.a) on.push(b); if (b.a === 1) break; } return on.reverse().reduce((b, t) => over(t, b), [58, 26, 7]); };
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

  await kit.go(); await until(`document.querySelectorAll('.tiles canvas.drawn').length > 2`); await named('templates'); await contrast('templates');
  await tabTo(`e.dataset.template === 't-tips'`, 'a template'); await key('Enter');
  await until(`!document.documentElement.classList.contains('picking') && document.activeElement.closest('.card')`, 'focus in the first scene'); ok(true, `Enter opens it, and focus is in scene 1: ${await at()}`);
  const count = (await doc()).scenes.length;
  await tabTo(`e.id === 'addscene'`, '+ Add scene', 120); await key('Enter'); await until(`document.getElementById('picker').open`); await named('scene picker');
  await key('Escape'); await until(`!document.getElementById('picker').open`); ok(await at() === 'addscene', 'Escape closes the picker and focus is back on its button', await at());
  await key('Enter'); await until(`document.getElementById('picker').open`); await tabTo(`e.dataset.type === 'quote'`, 'the quote scene', 30); await key('Enter');
  await until(`JSON.parse(document.getElementById('json').value).scenes.length === ${count + 1} && document.activeElement.closest('.card.on')`, 'focus in the new scene'); ok(true, `the scene is added, and focus is in it: ${await at()}`);
  await tabTo(`e.dataset.do === 'delete' && e.closest('.card.on')`, 'Delete of this scene', 12, await ev(`!document.activeElement.matches('.open')`)); await key('Enter'); await kit.nap(300); ok(await ev(`document.activeElement.textContent`) === 'Undo', 'after Delete, focus is on Undo', await at());
  await key('Enter'); await until(`JSON.parse(document.getElementById('json').value).scenes.length === ${count + 1}`); await kit.nap(200); ok(await ev(`Boolean(document.activeElement.closest('.card.on'))`), 'after Undo, focus is on the scene that came back', await at());
  await tabTo(`e.id === 'tab-scenes'`, 'the tabs', 60, true); await key('ArrowRight'); await kit.nap(200); ok(await at() === 'tab-json', 'an arrow changes the tab'); await key('Tab'); await key('Tab'); ok(await at() !== 'json', 'Tab gets out of the JSON box'); await named('JSON tab'); await contrast('JSON tab');
  await run(`document.getElementById('tab-scenes').click(); document.getElementById('play').focus()`);
  await tabTo(`e.id === 'seek'`, 'the place slider', 3); await key('Home'); await kit.nap(150); await key('ArrowRight'); await key('ArrowRight'); await kit.nap(200); ok(await ev(`document.getElementById('time').textContent`) === '1.0 s', 'an arrow moves the preview by half a second', await ev(`document.getElementById('time').textContent`));
  ok(/^1 of \d+ seconds$/.test(await ev(`document.getElementById('seek').getAttribute('aria-valuetext')`)), 'and the place is said in seconds');
  ok(!dark.length, 'the focused control always has a visible ring', [...new Set(dark)]);

  // every form of every scene type
  await run(`document.getElementById('tab-json').click()`); await kit.paste({ scenes: types().map(readyScene) }); await run(`document.getElementById('tab-scenes').click()`);
  for (let i = 0; i < types().length; i++) { await run(`const c = document.querySelectorAll('#cards > li')[${i}]; if (!c.classList.contains('on')) c.querySelector('.open').click();`); if (tree) { await kit.nap(60); const { nodes } = await kit.send('Accessibility.getFullAXTree'), none = nodes.filter(n => !n.ignored && CONTROLS.has(n.role?.value) && !n.name?.value?.trim()); if (none.length) ok(false, `the ${types()[i]} form has a control without a name`, none.map(n => n.role.value)); } }
  ok(true, `the forms of ${types().length} scene types were opened`); await contrast('a scene form');
  ok(await ev(`document.getElementById('status').getAttribute('role') === 'status' && document.getElementById('toast').getAttribute('role') === 'status' && document.querySelector('#booth .say').getAttribute('role') === 'status'`), 'messages are marked to be read aloud');

  // recording by keyboard
  await kit.paste({ scenes: [{ type: 'title', text: 'Short', sec: 0.8 }] }); await run(`document.getElementById('record').focus()`); await key('Enter'); await until('kkFiles.length', 'the recording', 30_000); await kit.nap(200); ok(await at() === 'record', 'after recording, focus is back on Record', await at());

  if (tree) {
    await kit.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await run(`document.getElementById('templates').click()`); await until(`document.querySelectorAll('.tiles canvas.drawn').length > 2`);
    const moved = await ev(`(async () => { const b = document.querySelector('[data-template=t-quiz]'), c = b.querySelector('canvas'), was = c.toDataURL(); b.focus(); b.dispatchEvent(new PointerEvent('pointerenter')); await new Promise(r => setTimeout(r, 700)); return { moved: c.toDataURL() !== was, slow: [...document.querySelectorAll('*')].some(e => parseFloat(getComputedStyle(e).transitionDuration) > 0) }; })()`);
    ok(!moved.moved && !moved.slow, 'with reduced motion, template pictures stand still and nothing slides', moved);
  } else note('names and reduced motion were not checked in this browser');
}
