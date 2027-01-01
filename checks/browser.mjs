// Drives one browser with nothing but Node. Chrome and Edge are spoken to over their DevTools socket,
// Firefox and Safari through the driver that comes with them (geckodriver, safaridriver) with plain fetch.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const nap = ms => new Promise(ok => setTimeout(ok, ms));
export const freePort = () => new Promise(ok => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

const { PROGRAMFILES: P64, 'PROGRAMFILES(X86)': P86 } = process.env;
const PLACES = {
  chrome: [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', ...[P64, P86].filter(Boolean).map(d => join(d, 'Google/Chrome/Application/chrome.exe'))],
  edge: [process.env.EDGE_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/microsoft-edge', ...[P86, P64].filter(Boolean).map(d => join(d, 'Microsoft/Edge/Application/msedge.exe'))],
};
/** End a program and what it started. */
function end(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']); else child.kill('SIGKILL');
}

async function devtools(name, flags) {
  const program = PLACES[name].find(p => p && existsSync(p));
  if (!program) throw new Error(`${name} was not found on this computer.`);
  const profile = mkdtempSync(join(tmpdir(), 'kk-check-'));
  const child = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--window-size=1280,900', ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((ok, no) => {
    let log = '';
    child.once('error', no); child.once('exit', () => no(new Error(`${name} closed early.\n${log}`)));
    child.stderr.on('data', d => { log += d; const m = log.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); });
  });
  const ws = new WebSocket(endpoint), waiting = new Map(), errors = [], requests = [];
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0, sessionId;
  ws.onmessage = e => {
    const m = JSON.parse(e.data), w = waiting.get(m.id);
    if (w) { waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    if (m.method === 'Page.javascriptDialogOpening') { errors.push(`a dialog opened: ${m.params.message}`); send('Page.handleJavaScriptDialog', { accept: false }); }
  };
  const send = (method, params = {}, to = sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId: to })); });
  const { product } = await send('Browser.getVersion');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  for (const x of ['Runtime', 'Page', 'Network']) await send(`${x}.enable`);
  const KEYS = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  return {
    version: product.replace('/', ' ').replace('HeadlessChrome', 'Chrome'), errors, requests, send,
    async run(body) {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async open(url) { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url }); },
    async click(css) { await this.run(`document.querySelector(${JSON.stringify(css)}).click()`); },
    async key(key, shift = false) {
      const text = key === 'Enter' ? '\r' : key.length === 1 ? key : undefined, all = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: KEYS[key] ?? key.toUpperCase().charCodeAt(0), modifiers: shift ? 8 : 0 };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', text, ...all }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...all });
    },
    async size(width, height) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); },
    async close() { ws.close(); const gone = new Promise(ok => child.once('exit', ok)); end(child); await gone; try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* a temporary folder */ } },
  };
}

async function webdriver(name) {
  const port = await freePort(), home = process.env.GECKOWEBDRIVER;
  const program = name === 'safari' ? 'safaridriver' : home ? join(home, process.platform === 'win32' ? 'geckodriver.exe' : 'geckodriver') : 'geckodriver';
  const child = spawn(program, ['--port', String(port)], { stdio: ['ignore', 'ignore', 'inherit'] }), base = `http://127.0.0.1:${port}`;
  let lost; child.once('error', e => { lost = e; });
  const ask = async (method, path, body) => {
    const r = await fetch(base + path, { method, ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) }), { value } = await r.json();
    if (value?.error) throw new Error(`${value.error}: ${value.message}`);
    return value;
  };
  for (let i = 0; ; i++) { try { await ask('GET', '/status'); break; } catch (e) { if (lost || i > 100) { end(child); throw lost ?? e; } await nap(100); } }
  const wants = name === 'safari' ? { browserName: 'safari' } : { browserName: 'firefox', 'moz:firefoxOptions': { args: ['-headless', '--width=1280', '--height=900'] } };
  let made;
  try { made = await ask('POST', '/session', { capabilities: { alwaysMatch: wants } }); } catch (e) { end(child); throw e; }
  const at = `/session/${made.sessionId}`, TAB_TO_ALL = name === 'safari' ? '\uE00A' : '',          // in Safari, Tab alone skips buttons unless a setting is on; Option and Tab reaches them
    CODES = { Tab: '\uE004', Enter: '\uE007', Escape: '\uE00C', End: '\uE010', Home: '\uE011', ArrowLeft: '\uE012', ArrowUp: '\uE013', ArrowRight: '\uE014', ArrowDown: '\uE015' };
  await ask('POST', `${at}/window/rect`, { width: 1280, height: 900 }).catch(() => {});
  await ask('POST', `${at}/timeouts`, { script: 120_000, pageLoad: 60_000 });
  return {
    version: `${name === 'safari' ? 'Safari' : 'Firefox'} ${made.capabilities.browserVersion}`, errors: [], requests: null,
    async run(body) {
      const r = await ask('POST', `${at}/execute/async`, { script: `const done = arguments[arguments.length - 1]; (async () => { ${body} })().then(v => done({ v: v === undefined ? null : v }), e => done({ e: String(e) }));`, args: [] });
      if (r.e) throw new Error(r.e);
      return r.v;
    },
    async open(url) { await ask('POST', `${at}/url`, { url: 'about:blank' }); await ask('POST', `${at}/url`, { url }); },
    async click(css) {
      const found = await ask('POST', `${at}/element`, { using: 'css selector', value: css });
      try { await ask('POST', `${at}/element/${Object.values(found)[0]}/click`, {}); } catch (e) { throw new Error(`${e.message} ${JSON.stringify(await this.run(`const r = document.querySelector(${JSON.stringify(css)}).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, page: [innerWidth, innerHeight, scrollY, document.documentElement.scrollHeight] }`))}`); }
    },
    async key(key, shift = false) {
      const value = CODES[key] ?? key, tap = [{ type: 'keyDown', value }, { type: 'keyUp', value }];
      const held = [shift && '\uE008', key === 'Tab' && TAB_TO_ALL].filter(Boolean);
      await ask('POST', `${at}/actions`, { actions: [{ type: 'key', id: 'keys', actions: [...held.map(value => ({ type: 'keyDown', value })), ...tap, ...held.map(value => ({ type: 'keyUp', value }))] }] });
    },
    async size(width, height) { await ask('POST', `${at}/window/rect`, { width, height }); },
    async close() { await ask('DELETE', at).catch(() => {}); end(child); },
  };
}

// What every page gets: errors are written down, downloads are kept instead of saved.
const LISTEN = `
  if (!window.kkErrors) {
    window.kkErrors = []; window.kkFiles = []; const urls = new Map(), make = URL.createObjectURL.bind(URL), click = HTMLAnchorElement.prototype.click;
    addEventListener('error', e => kkErrors.push(e.message)); addEventListener('unhandledrejection', e => kkErrors.push(String(e.reason)));
    URL.createObjectURL = x => { const u = make(x); urls.set(u, x); return u; };
    HTMLAnchorElement.prototype.click = function () { if (this.download) kkFiles.push({ name: this.download, blob: urls.get(this.href) }); else click.call(this); };
  }`;

/** A page of the kit in a fresh browser, with short ways to use it. */
export async function openKit(name, base, flags = []) {
  const b = await (name === 'chrome' || name === 'edge' ? devtools : webdriver)(name, flags);
  const ev = expression => b.run(`return (${expression})`);
  async function until(expression, what, ms = 20_000) {
    const end = Date.now() + ms;
    for (;;) { const v = await ev(expression).catch(() => false); if (v) return v; if (Date.now() > end) throw new Error(`waited ${ms / 1000} s for: ${what ?? expression}. The page says: ${await ev(`document.getElementById('status').textContent`).catch(() => '?')}`); await nap(80); }
  }
  const kit = {
    ...b, ev, until, nap, name, click: css => b.click(css),
    /** Open the page. `path` may hold a share link. */
    async go(path = '') { await b.open(base + path); await until(`document.readyState === 'complete' && (document.documentElement.classList.contains('picking') || document.getElementById('cards').children.length || document.getElementById('json').value)`, 'the page to start'); await b.run(LISTEN); },
    status: () => ev(`document.getElementById('status').textContent`),
    doc: () => ev(`JSON.parse(document.getElementById('json').value)`),
    /** Put a script in the JSON box, as if it was pasted. */
    async paste(script) { await b.run(`const back = document.getElementById('view-json').hidden; if (back) document.getElementById('tab-json').click(); const box = document.getElementById('json'); box.value = ${JSON.stringify(typeof script === 'string' ? script : JSON.stringify(script))}; box.dispatchEvent(new Event('input', { bubbles: true })); if (back) document.getElementById('tab-scenes').click(); await new Promise(ok => setTimeout(ok, 300));`); await nap(150); },          // the page reads it after 250 ms, and its own clock keeps the order on a slow computer
    async type(css, text) { await b.run(`const x = document.querySelector(${JSON.stringify(css)}); x.focus(); x.value = ${JSON.stringify(text)}; x.dispatchEvent(new Event('input', { bubbles: true }));`); await nap(250); },
    /** Give a file to a file input. */
    async give(css, file, type, bytes) {
      await b.run(`const raw = atob(${JSON.stringify(Buffer.from(bytes).toString('base64'))}), box = new DataTransfer(), x = document.querySelector(${JSON.stringify(css)});
        box.items.add(new File([Uint8Array.from(raw, c => c.charCodeAt(0))], ${JSON.stringify(file)}, { type: ${JSON.stringify(type)} })); x.files = box.files; x.dispatchEvent(new Event('change', { bubbles: true }));`);
    },
    /** The last file the page saved: { name, bytes }. */
    async saved() {
      const r = await b.run(`const f = kkFiles.at(-1); if (!f) return null; const r = new FileReader(); await new Promise(ok => { r.onload = ok; r.readAsDataURL(f.blob); }); return { name: f.name, type: f.blob.type, data: r.result.split(';base64,')[1] };`);
      return r && { name: r.name, type: r.type, bytes: Buffer.from(r.data, 'base64') };
    },
    async mistakes() { return [...b.errors, ...await ev('window.kkErrors ?? []')]; },
  };
  return kit;
}
