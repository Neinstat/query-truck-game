/**
 * Checks the word cards (BlockInput) in a real browser through the harness page.
 *   npm run dev            (in one terminal)
 *   node scripts/blocks-e2e.mjs [http://localhost:5173]
 * Needs Playwright with Chromium installed. Exits with 1 when a case fails.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://localhost:5173';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
};

const browser = await chromium.launch();
const errors = [];

async function open(context) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/?harness=blocks`);
  await page.waitForSelector('.block-tray .block');
  return page;
}
const sql = (page) => page.locator('#sql').innerText().then((t) => t.trim());
const tray = (page, word) => page.locator('.block-tray .block', { hasText: new RegExp(`^${word.replace(/[;,]/g, '\\$&')}$`) }).first();
const placed = (page) => page.locator('.block-placed').allInnerTexts();
const box = async (loc) => (await loc.boundingBox());
const centre = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

async function place(page, words) {
  for (const w of words) await tray(page, w).click();
}
async function reset(page) {
  await page.reload();
  await page.waitForSelector('.block-tray .block');
}
/** Press on a card, move in steps to (x, y), optionally run `during`, and release. */
async function drag(page, from, to, during, steps = 12) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.waitForTimeout(350); // let the gap finish sliding
  if (during) await during();
  await page.mouse.up();
  await page.waitForTimeout(120);
}

const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
let page = await open(context);

// 1 to 3: taps and clear
await place(page, ['SELECT', 'name']);
check('tap a tray card adds it', (await sql(page)) === 'SELECT name', await sql(page));
await page.locator('.block-placed', { hasText: /^name$/ }).click();
check('tap a placed card sends it back', (await sql(page)) === 'SELECT', await sql(page));
await place(page, ['name']);
await page.getByRole('button', { name: /clear/i }).click();
check('Clear empties the answer', (await sql(page)) === '' && (await placed(page)).length === 0);

// 4: drag a tray card between two placed cards, and see the gap open to its width
await reset(page);
await place(page, ['SELECT', 'name', ';']);
{
  const from = centre(await box(tray(page, 'FROM')));
  const cards = await page.locator('.block-placed').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const target = { x: cards[1].x - 4, y: cards[1].y + cards[1].height / 2 };
  const fromWidth = (await box(tray(page, 'FROM'))).width;
  let gapWidth = 0;
  let gaps = 0;
  await drag(page, from, target, async () => {
    gaps = await page.locator('.block-gap-on').count();
    gapWidth = (await page.locator('.block-gap-on').first().boundingBox())?.width ?? 0;
    check('the answer shows a ghost card while dragging', (await page.locator('.block-ghost').count()) === 1);
  });
  check('exactly one gap is open while dragging', gaps === 1, String(gaps));
  check('the gap is as wide as the dragged card', Math.abs(gapWidth - fromWidth - 0) < 12, `${gapWidth} vs ${fromWidth}`);
  check('a tray card dropped between two cards is inserted there', (await sql(page)) === 'SELECT FROM name ;', await sql(page));
  check('no gap, ghost or dragging style is left after the drop', (await page.locator('.block-gap-on, .block-ghost, .block-answer-dragging').count()) === 0);
}

// 5: reorder a placed card
await reset(page);
await place(page, ['SELECT', 'name', 'FROM', 'suppliers', ';']);
{
  const cards = await page.locator('.block-placed').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const last = cards[4];
  await drag(page, { x: last.x + last.width / 2, y: last.y + 20 }, { x: cards[0].x + 2, y: cards[0].y + 20 });
  check('dragging a placed card to the front reorders it', (await sql(page)) === '; SELECT name FROM suppliers', await sql(page));
  check('the answer still has five cards, none doubled', (await placed(page)).length === 5);
}

// 6: dragging a placed card out sends it back to the tray
await reset(page);
await place(page, ['SELECT', 'name', ';']);
{
  const b = await box(page.locator('.block-placed', { hasText: /^name$/ }));
  await drag(page, centre(b), { x: 500, y: 700 });
  check('dropping a placed card outside the answer removes it', (await sql(page)) === 'SELECT ;', await sql(page));
  check('and its tray card is available again', await tray(page, 'name').isEnabled());
}

// 7: a tray card dropped outside is not added; 8: into an empty answer
await reset(page);
{
  await drag(page, centre(await box(tray(page, 'SELECT'))), { x: 500, y: 700 });
  check('a tray card dropped outside the answer is not added', (await sql(page)) === '');
  const answer = await box(page.locator('.block-answer'));
  await drag(page, centre(await box(tray(page, 'SELECT'))), centre(answer));
  check('a tray card dropped into an empty answer is added', (await sql(page)) === 'SELECT', await sql(page));
}

// 9: no click after a drag
await reset(page);
await place(page, ['SELECT']);
{
  const answer = await box(page.locator('.block-answer'));
  await drag(page, centre(await box(tray(page, 'name'))), { x: answer.x + answer.width - 10, y: answer.y + answer.height / 2 });
  check('a drag is not also counted as a tap', (await sql(page)) === 'SELECT name', await sql(page));
  await tray(page, 'suppliers').click();
  check('taps work normally right after a drag', (await sql(page)).endsWith('suppliers'), await sql(page));
}

// 10: the last hovered gap wins, after wandering about
await reset(page);
await place(page, ['SELECT', 'name', 'FROM', ';']);
{
  const cards = await page.locator('.block-placed').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const from = centre(await box(tray(page, 'suppliers')));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(cards[3].x + 5, cards[3].y + 20, { steps: 10 });
  await page.mouse.move(cards[0].x + 5, cards[0].y + 20, { steps: 10 });
  await page.waitForTimeout(300);
  await page.mouse.move(cards[2].x + cards[2].width - 3, cards[2].y + 20, { steps: 10 });
  await page.waitForTimeout(300);
  // What you see is what you get: the card lands in the gap that is open when you let go.
  const open = await page.locator('.block-gap').evaluateAll((els) => els.findIndex((e) => e.classList.contains('block-gap-on')));
  await page.mouse.up();
  await page.waitForTimeout(100);
  const words = ['SELECT', 'name', 'FROM', ';'];
  words.splice(open, 0, 'suppliers');
  check('after wandering over the cards the card lands in the gap that was open', open >= 0 && (await sql(page)) === words.join(' '), `${await sql(page)} (gap ${open})`);
}

// 11: stress: a long fast drag stays responsive and never throws
await reset(page);
await place(page, ['SELECT', 'name', 'FROM', ';']);
{
  const answer = await box(page.locator('.block-answer'));
  const from = centre(await box(tray(page, 'suppliers')));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const started = Date.now();
  for (let i = 0; i < 240; i++) {
    await page.mouse.move(answer.x + 20 + ((i * 13) % (answer.width - 40)), answer.y + answer.height / 2 + Math.sin(i / 5) * 20);
  }
  const took = Date.now() - started;
  const alive = await page.evaluate(() => 1 + 1);
  await page.mouse.up();
  check('240 quick pointer moves finish in good time and the page stays alive', alive === 2 && took < 6000, `${took} ms`);
  check('and the drop after the stress still lands', (await placed(page)).length === 5, String((await placed(page)).length));
}

// 12: releasing the mouse outside the window never leaves a stuck drag
await reset(page);
await place(page, ['SELECT', 'name']);
{
  const b = await box(page.locator('.block-placed', { hasText: /^name$/ }));
  await page.mouse.move(b.x + 10, b.y + 10);
  await page.mouse.down();
  await page.mouse.move(-30, 400, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  check('letting go outside the window ends the drag cleanly', (await page.locator('.block-ghost, .block-gap-on').count()) === 0);
  await tray(page, 'FROM').click();
  check('and the cards still respond to taps', (await sql(page)).endsWith('FROM'), await sql(page));
}
await context.close();

// 13: touch drag
{
  const touch = await browser.newContext({ viewport: { width: 900, height: 800 }, hasTouch: true });
  page = await open(touch);
  const cdp = await touch.newCDPSession(page);
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await place(page, ['SELECT', ';']);
  const cards = await page.locator('.block-placed').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const from = centre(await box(tray(page, 'name')));
  await send('touchStart', from.x, from.y);
  for (let i = 1; i <= 10; i++) await send('touchMove', from.x + ((cards[1].x - from.x) * i) / 10, from.y + ((cards[1].y + 20 - from.y) * i) / 10);
  await page.waitForTimeout(350);
  await send('touchEnd', 0, 0);
  await page.waitForTimeout(150);
  check('a touch drag inserts a card between two others', (await sql(page)) === 'SELECT name ;', await sql(page));
  await touch.close();
}

check('no page errors or console errors during all of this', errors.length === 0, errors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
