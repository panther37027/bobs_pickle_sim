/** On phones and tablets: see the projects in playwright.config.ts. */
import { type Page, expect, test } from '@playwright/test';

const open = async (page: Page, link = '#coach') => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto(`./${link}`);
  await page.waitForFunction(() => window.__sim?.ready());
};
const state = (page: Page) => page.evaluate(() => window.__sim!.state());
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Everything fixed to the page is inside the window, and big enough to tap. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll('#situation, #look, #bob, #timeline, #timeline *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        out.push(`${el.id || el.className} is outside`);
    }
    for (const el of document.querySelectorAll('button')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.height < 39 || r.width < 30)) out.push(`${el.textContent} is small`);
    }
    const [a, b] = ['#situation', '#bob'].map((s) =>
      document.querySelector(s)!.getBoundingClientRect(),
    );
    if (a!.bottom > b!.top && a!.right > b!.left) out.push('Bob covers the choices');
    return out;
  });
  expect(wrong).toEqual([]);
}

test('E2E-20 plays by touch, with everything on the screen and big enough to tap', async ({
  page,
}) => {
  await open(page, '#third-shot/drop');
  await fits(page);
  await button(page, 'Next shot').tap();
  expect((await state(page)).shot).toBe(0);
  await button(page, 'Play').tap();
  await page.waitForFunction(() => window.__sim!.state().shot === 1);
  await button(page, 'Pause').tap();
  expect((await state(page)).playing).toBe(false);
  await page.getByRole('button', { name: /Drive/ }).tap();
  expect(await state(page)).toMatchObject({ choice: 'drive', playing: true });
});

test('E2E-21 the View panel opens and closes, and changes the view', async ({ page }) => {
  await open(page);
  const look = page.locator('#look');
  if ((await look.getAttribute('open')) === null) await look.locator('summary').tap();
  await button(page, 'Side').tap();
  expect((await state(page)).view).toBe('side');
  await look.locator('summary').tap();
  await expect(button(page, 'Side')).toBeHidden();
});

test('E2E-22 held upright, it all still fits', async ({ page }) => {
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.height, height: size.width });
  await open(page, '#smash/middle');
  const look = page.locator('#look');
  if ((await look.getAttribute('open')) !== null) await look.locator('summary').tap();
  await fits(page);
});

test('E2E-24 the opening screen and the way back to it fit, and work by touch', async ({
  page,
}) => {
  await open(page, '');
  const size = page.viewportSize()!;
  for (const [width, height] of [
    [size.width, size.height],
    [size.height, size.width],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const name of [/^Coach/, /^Learn/]) {
      const box = (await page.getByRole('link', { name }).boundingBox())!;
      expect(box.height).toBeGreaterThan(43);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  }
  await page.setViewportSize(size);
  await page.getByRole('link', { name: /^Coach/ }).tap();
  await expect(page.locator('#timeline')).toBeVisible();
  await fits(page);
  // The way back hasn't squeezed the row of buttons out of its box.
  const spills = await page
    .locator('.row')
    .evaluate((row) => [row, ...row.children].some((el) => el.scrollWidth > el.clientWidth + 1));
  expect(spills).toBe(false);
  await page.getByRole('link', { name: 'Coach or Learn' }).tap();
  await expect(page.getByRole('link', { name: /^Learn/ })).toBeVisible();
});

/** In a lesson, held either way, nothing's off the screen, cut off, covered or too small to tap. */
async function lessonFits(page: Page) {
  const size = page.viewportSize()!;
  for (const [width, height] of [
    [size.height, size.width],
    [size.width, size.height],
  ] as const) {
    await page.setViewportSize({ width, height });
    const wrong = await page.evaluate(() => {
      const out: string[] = [];
      const card = document.querySelector('#lesson')!.getBoundingClientRect();
      for (const el of document.querySelectorAll('#lesson, #lesson *, #lesson-title')) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        const name = el.id || el.textContent;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          out.push(`${name} is outside`);
        if (el.matches('button, a') && (r.height < 39 || r.width < 39))
          out.push(`${name} is small`);
        if (el.matches('button, a') && el.scrollWidth > el.clientWidth + 1)
          out.push(`${name} is cut off`);
      }
      if (card.height > innerHeight * 0.52) out.push(`the card is ${card.height} high`);
      const title = document.querySelector('#lesson-title')!.getBoundingClientRect();
      if (title.bottom > card.top) out.push('the title is under the card');
      const ways = document.querySelector('.ways')!.getBoundingClientRect();
      const label = document.querySelector('#lesson .shot')!.getBoundingClientRect();
      if (ways.top < label.bottom && ways.bottom > label.top && ways.left < label.right)
        out.push('the buttons cover the label');
      return out;
    });
    expect(wrong, `${width} by ${height}`).toEqual([]);
  }
}

test('E2E-23 a lesson by touch, with everything on the screen and big enough to tap', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, '#learn/smash'); // the most answers, and the longest
  const fit = () => lessonFits(page);
  await fit();
  await button(page, '▶ Start').tap();
  await page.waitForFunction(() => window.__sim!.state().step === 'frozen');
  await fit();
  await page.getByRole('button', { name: /^Sharp angle/ }).tap();
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await fit();
  await page.getByRole('link', { name: 'All lessons' }).tap();
  await expect(page.locator('.count')).toHaveText('1 of 8 done');
});

test('E2E-25 what can go wrong fits by touch, and the court doesn’t move when it’s offered', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, '#learn/lob');
  const top = async () => (await page.locator('#lesson').boundingBox())!.y;
  await button(page, '▶ Start').tap();
  await page.waitForFunction(() => window.__sim!.state().step === 'frozen');
  await page.getByRole('button', { name: /^Dink it back/ }).tap();
  const before = await top();
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  expect(Math.abs((await top()) - before)).toBeLessThan(30); // Bob's words can take another line
  await lessonFits(page);
  await button(page, 'What can go wrong').tap();
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await lessonFits(page);
});
