/** On phones and tablets: see the projects in playwright.config.ts. */
import { type Page, expect, test } from '@playwright/test';

const open = async (page: Page, link = '') => {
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
  await page.addInitScript(() => (window.__lessonsOpen = true));
  await open(page);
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
