import { type Page, expect, test } from '@playwright/test';

/** Opens a situation and waits for the first picture. Fails on any error the page reports. */
async function open(page: Page, link = '') {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`./${link}`);
  await page.waitForFunction(() => window.__sim?.ready());
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__sim!.state());
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('E2E-01 opens on the first situation, with its players and no errors', async ({ page }) => {
  const errors = await open(page);
  expect(await state(page)).toMatchObject({
    situation: 'serve',
    choice: 'deep',
    t: 0,
    playing: false,
    venue: 'gym',
  });
  expect(await page.evaluate(() => window.__sim!.people())).toBe(true);
  await expect(page.locator('.words')).toHaveText('Where should your serve land?');
  await expect(page.locator('#loading')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('E2E-02 plays to the end, with Bob’s lesson there; paused, it stops drawing', async ({
  page,
}) => {
  test.setTimeout(60_000); // all of it, drawn without a graphics card
  await open(page, '#speed-up/below');
  await button(page, 'Play').click();
  await page.waitForFunction(() => window.__sim!.state().shot === 1);
  await expect(page.locator('.shot')).toHaveText('Speed-up');
  await expect(page.locator('.facts')).toContainText('Into the net');
  await page.waitForFunction(() => !window.__sim!.state().playing);
  const { t, length } = await state(page);
  expect(t).toBeCloseTo(length, 5);
  await expect(page.locator('.words')).toContainText('Dink this one');
  await expect(button(page, 'Play again')).toBeVisible();
  const frames = await page.evaluate(() => window.__sim!.frames());
  await page.waitForTimeout(500); // nothing should happen in it
  expect(await page.evaluate(() => window.__sim!.frames())).toBeLessThanOrEqual(frames + 1);
});

test('E2E-03 steps from shot to shot, and back to just where it was', async ({ page }) => {
  await open(page, '#third-shot/drop');
  const ball = () => page.evaluate(() => window.__sim!.ball());
  await button(page, 'Next shot').click();
  await button(page, 'Next shot').click();
  expect(await state(page)).toMatchObject({ shot: 1, playing: false });
  await expect(page.locator('.shot')).toHaveText('Third-shot drop');
  const there = await ball();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Period');
  expect(await ball()).not.toEqual(there);
  await page.keyboard.press('Comma');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  expect(await ball()).toEqual(there);
  // The time can be dragged.
  await page.getByLabel('Time', { exact: true }).fill('1000');
  expect((await state(page)).shot).toBe(3);
});

test('E2E-04 picks situations and choices, and the link follows', async ({ page }) => {
  await open(page);
  await button(page, '☰ Situations').click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /The dink/ })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5. The dink');
  await page.getByRole('button', { name: /Pop-up/ }).click();
  expect(await state(page)).toMatchObject({ situation: 'dink', choice: 'pop-up', playing: true });
  expect(new URL(page.url()).hash).toBe('#dink/pop-up');
  await page.keyboard.press('Digit1');
  expect(await state(page)).toMatchObject({ choice: 'cross-court', playing: true });
  await button(page, 'Previous situation').click();
  expect(await state(page)).toMatchObject({ situation: 'reset', playing: false });
  // A link to one opens it, in the same page or a new one.
  await page.evaluate(() => (location.hash = '#lob/short'));
  await page.waitForFunction(() => window.__sim!.state().situation === 'lob');
  expect((await state(page)).choice).toBe('short');
});

test('E2E-05 looks from every view, and turns when dragged', async ({ page }) => {
  await open(page, '#smash');
  const seen = new Set<string>();
  const camera = () => page.evaluate(() => JSON.stringify(window.__sim!.camera()));
  for (const name of ['Your end', 'Behind you', 'Side', 'Top', 'Their end']) {
    await button(page, name).click();
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
    seen.add(await camera());
  }
  expect(seen.size).toBe(5);
  await page.mouse.move(500, 250);
  await page.mouse.down();
  await page.mouse.move(600, 260, { steps: 3 });
  await page.mouse.up();
  expect(seen.has(await camera())).toBe(false);
  expect((await state(page)).view).toBeNull();
});

test('E2E-06 slows down, stops at each shot, and hides what’s not wanted', async ({ page }) => {
  test.setTimeout(60_000); // two shots, drawn without a graphics card
  await open(page, '#dink/straight');
  await button(page, 'Half speed').click();
  await expect(button(page, 'Half speed')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Full speed').click();
  await page.getByLabel('Stop at each shot').check();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !window.__sim!.state().playing);
  expect((await state(page)).shot).toBe(0);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !window.__sim!.state().playing);
  expect((await state(page)).shot).toBe(1);
  const tag = page.locator('#names span', { hasText: 'You' });
  await expect(tag).toBeVisible();
  await page.getByLabel('Names').uncheck();
  await expect(tag).toBeHidden();
});

test('E2E-07 every location opens by its link or from the list', async ({ page }) => {
  const errors = await open(page, 'wailupe/#serve/short');
  expect(await state(page)).toMatchObject({ venue: 'wailupe', choice: 'short' });
  for (const id of ['tropical', 'jones-farm', 'gym']) {
    await page.getByLabel('Location').selectOption(id);
    await page.waitForFunction((v) => window.__sim!.state().venue === v, id);
  }
  expect(errors).toEqual([]);
});

test('E2E-08 Credits name everyone, and the version', async ({ page }) => {
  await open(page);
  await button(page, 'Credits').click();
  const credits = page.getByRole('dialog');
  await expect(credits).toContainText('made by Claude and Dan');
  await expect(credits).toContainText(/Sim \d+\.\d+\.\d+/);
  for (const who of ['bmccoy2', 'Quaternius', 'Lublin University of Technology'])
    await expect(credits).toContainText(who);
  await button(page, 'Close').click();
  await expect(credits).toHaveCount(0);
});

test('E2E-09 still opens, without players, if the models can’t be loaded', async ({ page }) => {
  await page.route('**/*.glb', (r) => r.abort());
  await page.goto('./');
  await page.waitForFunction(() => window.__sim?.ready());
  expect(await page.evaluate(() => window.__sim!.people())).toBe(false);
  await button(page, 'Next shot').click();
  expect((await state(page)).shot).toBe(0);
});

/** As it'll be once lessons are ready. */
const withLessons = (page: Page) => page.addInitScript(() => (window.__lessonsOpen = true));

test('E2E-12 the opening screen leads to Coach and Learn and back, and v0.1 links still work', async ({
  page,
}) => {
  await withLessons(page);
  const errors = await open(page);
  const heading = page.getByRole('heading', { level: 1 });
  const go = (name: string | RegExp) => page.getByRole('link', { name }).click();
  await expect(heading).toHaveText('Bob’s Pickle Sim');
  await expect(page.locator('#timeline')).toBeHidden();
  await page.keyboard.press('Space'); // nothing to play here
  expect(await state(page)).toMatchObject({ place: 'home', playing: false });

  await go(/^Coach/);
  await expect(heading).toHaveText('1. The serve');
  expect(new URL(page.url()).hash).toBe('#serve/deep');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__sim!.state().playing);
  await go('Coach or Learn');
  await expect(heading).toHaveText('Bob’s Pickle Sim');
  expect((await state(page)).playing).toBe(false);

  await go(/^Learn/);
  await expect(page.getByRole('navigation', { name: 'Lessons' }).getByRole('link')).toHaveCount(8);
  await go(/The dink/);
  await expect(heading).toHaveText('The dink');
  expect(new URL(page.url()).hash).toBe('#learn/dink');
  await go(/Lessons/);
  await expect(heading).toHaveText('Lessons with Bob');
  await page.goBack();
  await expect(heading).toHaveText('The dink');

  // A link from v0.1 skips all that.
  await page.evaluate(() => (location.hash = '#third-shot/drive'));
  await expect(heading).toHaveText('3. The third shot');
  expect(await state(page)).toMatchObject({ place: 'coach', choice: 'drive' });
  await expect(page.locator('#start')).toBeHidden();
  expect(errors).toEqual([]);
});

test('E2E-13 until lessons are ready, nothing leads to them', async ({ page }) => {
  await open(page, '#learn/dink');
  expect(await state(page)).toMatchObject({ place: 'coach', situation: 'serve' });
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.getByRole('link', { name: /Learn/ })).toHaveCount(0);
});
