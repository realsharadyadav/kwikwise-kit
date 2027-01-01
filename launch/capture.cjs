// Photographs the real playground while a person's steps are done in it: pick a template, type, record.
// node launch/capture.cjs   (needs `npm run dev` running, and Playwright)
const { chromium } = require('playwright'), { writeFileSync, mkdirSync } = require('node:fs'), { join } = require('node:path');
const WORDS = [['Write your first question here', 'Which planet is the hottest?'], ['First answer', 'Mercury'], ['Right answer', 'Venus'], ['Third answer', 'Mars']];
(async () => {
  const browser = await chromium.launch();
  for (const [name, width, height] of [["wide", 1440, 810], ["tall", 480, 800]].filter(x => !process.argv[2] || x[0] === process.argv[2])) {
    const dir = join(__dirname, 'ui', name), log = { width, height, shots: [] }; mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: 'light' });
    await page.goto('http://localhost:4400/'); await page.waitForTimeout(2500);
    const box = async l => { const b = await l.boundingBox(); return b && [b.x, b.y, b.width, b.height].map(Math.round); };
    let n = 0;
    const shot = async (step, extra = {}) => {
      const file = `${String(n++).padStart(2, '0')}.jpg`;
      await page.screenshot({ path: join(dir, file), type: 'jpeg', quality: 88 });
      log.shots.push({ file, step, preview: await box(page.locator('.stage > canvas')), ...extra });
    };
    const tile = page.locator('[data-template=t-quiz]');
    await page.locator('#way-hand').click(); await page.evaluate(() => { if (innerWidth < 700) scrollBy(0, document.querySelector('.panel').getBoundingClientRect().top - 90); }); await page.waitForTimeout(1500);
    await shot('gallery', { at: await box(tile) });
    await tile.click(); await page.waitForTimeout(700);
    await page.locator('#cards .card').nth(1).locator('button').first().click(); await page.waitForTimeout(700);
    const field = text => page.evaluateHandle(t => [...document.querySelectorAll('#sheet .body input, #sheet .body textarea')].find(e => e.value === t), text);
    const first = (await field(WORDS[0][0])).asElement();
    await first.scrollIntoViewIfNeeded(); await page.evaluate(() => { const c = document.querySelector('#sheet'); scrollBy(0, c.getBoundingClientRect().top - (innerWidth < 700 ? innerHeight * 0.52 : 24)); });
    await page.waitForTimeout(500);
    await page.evaluate(() => { document.documentElement.style.caretColor = 'transparent'; });
    const words = WORDS.map(w => w[0]);
    for (const [i, [old, now]] of WORDS.entries()) {
      const el = (await field(old)).asElement();
      await el.click({ clickCount: 3 }); await page.waitForTimeout(80);
      await shot('type', { at: await box(el), words: [...words] });
      for (let k = 1; k <= now.length; k++) { await page.keyboard.type(now[k - 1]); words[i] = now.slice(0, k); await page.waitForTimeout(40); await shot('type', { at: await box(el), words: [...words] }); }
    }
    await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await page.waitForTimeout(300);
    await shot('typed', { words: [...words], at: await box(page.locator('#record')) });
    const saved = page.waitForEvent('download', { timeout: 60000 });
    await page.locator('#record').click(); await page.waitForTimeout(3000);
    await shot('recording', { words: [...words], at: await box(page.locator('#record')), status: await page.locator('#status').textContent() });
    log.saved = (await saved).suggestedFilename(); await page.waitForTimeout(500);
    await shot('saved', { words: [...words], at: await box(page.locator('#record')), status: await page.locator('#status').textContent() });
    writeFileSync(join(dir, 'log.json'), JSON.stringify(log)); console.log(name, n, log.saved, log.shots.at(-1).status);
    await page.close();
  }
  await browser.close();
})();
