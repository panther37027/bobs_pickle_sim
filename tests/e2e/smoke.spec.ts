import { type Page, expect, test } from '@playwright/test';

/** Opens a situation and waits for the first picture. Fails on any error the page reports. */
async function open(page: Page, link = '#coach') {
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

test('E2E-01 Coach opens on the first situation, with its players and no errors', async ({
  page,
}) => {
  const errors = await open(page);
  expect(await state(page)).toMatchObject({
    situation: 'serve',
    choice: 'deep',
    t: 0,
    playing: false,
    venue: 'gym',
  });
  expect(await page.evaluate(() => window.__sim!.people())).toBe(true);
  await expect(page.locator('#bob .words')).toHaveText('Where should your serve land?');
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
  await expect(page.locator('#bob .shot')).toHaveText('Speed-up');
  await expect(page.locator('#bob .facts')).toContainText('Into the net');
  await page.waitForFunction(() => !window.__sim!.state().playing);
  const { t, length } = await state(page);
  expect(t).toBeCloseTo(length, 5);
  await expect(page.locator('#bob .words')).toContainText('Dink this one');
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
  await expect(page.locator('#bob .shot')).toHaveText('Third-shot drop');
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
  await page.goto('./#coach');
  await page.waitForFunction(() => window.__sim?.ready());
  expect(await page.evaluate(() => window.__sim!.people())).toBe(false);
  await button(page, 'Next shot').click();
  expect((await state(page)).shot).toBe(0);
});

test('E2E-12 the opening screen leads to Coach and Learn and back, and v0.1 links still work', async ({
  page,
}) => {
  const errors = await open(page, '');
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
  await expect(heading).toHaveText('5. The dink');
  expect(new URL(page.url()).hash).toBe('#learn/dink');
  await go(/Lessons/);
  await expect(heading).toHaveText('Lessons with Bob');
  await page.goBack();
  await expect(heading).toHaveText('5. The dink');

  // A link from v0.1 skips all that.
  await page.evaluate(() => (location.hash = '#third-shot/drive'));
  await expect(heading).toHaveText('3. The third shot');
  expect(await state(page)).toMatchObject({ place: 'coach', choice: 'drive' });
  await expect(page.locator('#start')).toBeHidden();
  expect(errors).toEqual([]);
});

/** Play a lesson up to its question, and wait for the answers. */
async function toQuestion(page: Page) {
  await button(page, '▶ Start').click();
  await page.waitForFunction(() => window.__sim!.state().step === 'frozen');
}
const answers = (page: Page) => page.getByRole('group', { name: 'Answers' }).getByRole('button');

test('E2E-10 a whole lesson, from the list to its tick, and the tick is there after a reload', async ({
  page,
}) => {
  test.setTimeout(90_000); // four balls, drawn without a graphics card
  const errors = await open(page, '#learn');
  const inList = page.getByRole('link', { name: /The speed-up/ });
  await expect(page.locator('.count')).toHaveText('0 of 8 done');
  await inList.click();
  const explained = () => page.waitForFunction(() => window.__sim!.state().step === 'explained');
  const words = page.locator('#lesson .words');
  const label = page.locator('#lesson .shot');

  await expect(words).toContainText('Watch how high this ball is');
  await expect(answers(page)).toHaveCount(0); // not until the question
  await toQuestion(page);
  await expect(words).toHaveText('Attack this one, or dink it?');
  await answers(page).first().click();
  await explained();
  await expect(label).toHaveText('Avoid');
  await expect(words).toContainText('Dink this one');
  // Another answer, by its number.
  await page.keyboard.press('Digit2');
  expect((await state(page)).step).toBe('picked');
  await explained();
  await expect(label).toHaveText('Best choice');

  await button(page, 'Next question').click();
  await expect(page.locator('.part')).toHaveText('Question 2 of 2');
  await page.locator('#lesson .words').click(); // off the button, so space plays
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__sim!.state().step === 'frozen');
  await page.keyboard.press('Digit1');
  await explained();
  await expect(page.getByRole('link', { name: 'Next lesson' })).toHaveAttribute(
    'href',
    '#learn/lob',
  );

  await page.getByRole('link', { name: '‹ Lessons' }).click();
  await expect(page.locator('.count')).toHaveText('1 of 8 done');
  await page.reload();
  await page.waitForFunction(() => window.__sim?.ready());
  await expect(inList).toContainText('✓ Done');
  await expect(page.locator('.card.done')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('E2E-11 no verdict, in words, colour or link, before the pick', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '#learn');
  const quiet = async () => {
    expect(await page.locator('body').innerText()).not.toMatch(/best|sometimes|avoid/i);
    await expect(page.locator('#lesson [style*="--verdict"]')).toHaveCount(0);
    await expect(page.locator('#lesson [aria-pressed="true"]')).toHaveCount(0);
  };
  await quiet();
  for (const id of ['serve', 'speed-up', 'lob']) {
    await page.evaluate((to) => (location.hash = `#learn/${to}`), id);
    await expect(button(page, '▶ Start')).toBeVisible();
    await quiet();
    await toQuestion(page);
    await expect(answers(page).first()).toBeVisible();
    await quiet();
    expect(new URL(page.url()).hash).toBe(`#learn/${id}`);
  }
  // Nor while it plays out: only the one they picked, once Bob has explained it.
  await answers(page).first().click();
  await expect(page.locator('#lesson [aria-pressed="true"]')).toHaveCount(1);
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await expect(page.locator('#lesson [style*="--verdict"]')).toHaveCount(1);
});

test('E2E-14 what can go wrong is offered only after an answer, then plays and is explained', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = await open(page, '#learn/third-shot');
  const slip = button(page, 'What can go wrong');
  await expect(slip).toBeHidden();
  await toQuestion(page);
  await expect(slip).toBeHidden();
  await page.keyboard.press('Digit3'); // nor by its number
  expect((await state(page)).step).toBe('frozen');
  await answers(page).first().click();
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await slip.click();
  expect((await state(page)).choice).toBe('high-drop');
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await expect(page.locator('#lesson .shot')).toHaveText('What can go wrong');
  await expect(page.locator('#lesson .words')).toContainText('A drop that floats is a gift');
  await expect(slip).toHaveAttribute('aria-pressed', 'true');
  // It isn't an answer, so it doesn't look like one they picked.
  await expect(page.locator('#lesson [aria-pressed="true"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

/** Press a key at the right moment: in the page, so a slow computer doesn't make it late. */
const swing = (page: Page, key: string) =>
  page.evaluate(
    (k) =>
      new Promise<void>((done) => {
        const look = () => {
          if (window.__sim!.state().step !== 'now') return void requestAnimationFrame(look);
          window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
          done();
        };
        look();
      }),
    key,
  );

test('E2E-15 from the dink lesson to playing it: aim, hit, a tip, a replay, and the next ball', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = await open(page, '#learn/dink');
  const yours = page.getByRole('link', { name: 'Play it' });
  const over = () => page.waitForFunction(() => window.__sim!.state().step === 'over');
  const words = page.locator('#practice .words');
  await toQuestion(page);
  await expect(yours).toBeHidden();
  await answers(page).first().click();
  await page.waitForFunction(() => window.__sim!.state().step === 'explained');
  await yours.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play the dink');
  await expect(page.locator('#lesson')).toBeHidden();
  const aim = () => page.evaluate(() => window.__sim!.aim()!);
  const before = await aim();
  await page.keyboard.press('ArrowLeft');
  expect((await aim()).x).toBeCloseTo(before.x - 0.2);

  await page.keyboard.press('Digit1'); // there's no ball yet
  expect((await state(page)).step).toBe('ready');
  const hit = swing(page, '1');
  await button(page, '▶ Start').click();
  await hit;
  expect(await state(page)).toMatchObject({ step: 'away', choice: 'yours' });
  await over();
  await expect(words).toContainText('Bob’s dink is in blue.');
  await expect(page.locator('#practice .shot')).toHaveText(/Good shot|Not quite/);
  await button(page, '↻ Replay').click();
  await page.waitForFunction(() => window.__sim!.state().playing);

  // The next one goes by.
  await button(page, 'Next ball').click();
  await expect(page.locator('#practice-title .ball')).toHaveText('Ball 2 of 5');
  await over();
  await expect(words).toContainText('It got past you');
  await page.getByRole('link', { name: '‹ Lesson' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5. The dink');
  expect(errors).toEqual([]);
});

test('E2E-16 the third shot can be played too, with its own shots', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await open(page, '#learn/third-shot/play');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play the third shot');
  const shots = page.getByRole('group', { name: 'Shots' }).getByRole('button');
  await expect(shots).toHaveText(['Drop', 'Drive', 'Lob']);
  expect((await state(page)).view).toBe('aim'); // over the net, to pick a spot
  const hit = swing(page, '1');
  await button(page, '▶ Start').click();
  await hit;
  expect(await state(page)).toMatchObject({ step: 'away', situation: 'third-shot', view: 'you' });
  await page.waitForFunction(() => window.__sim!.state().step === 'over');
  await expect(page.locator('#practice .words')).toContainText('Bob’s drop is in blue.');
  // Another lesson's shots replace these.
  await page.evaluate(() => (location.hash = '#learn/dink/play'));
  await expect(shots).toHaveText(['Dink', 'Drive', 'Lob']);
  expect(errors).toEqual([]);
});

test('E2E-17 the serve can be played: seen from the side as the ball drops, and aimed in its box', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = await open(page, '#learn/serve/play');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play the serve');
  const shots = page.getByRole('group', { name: 'Shots' }).getByRole('button');
  await expect(shots).toHaveText(['Serve', 'High serve']);
  expect((await state(page)).view).toBe('aim');
  // Their other box isn't where a serve goes.
  await page.waitForTimeout(500);
  const other = await page.evaluate(() => window.__sim!.onScreen(1.5, -5.5));
  await page.mouse.click(other.x, other.y);
  const aim = await page.evaluate(() => window.__sim!.aim()!);
  expect(aim.x).toBeLessThan(0);
  expect(aim.z).toBeCloseTo(-5.5, 0);
  const hit = swing(page, '1');
  await button(page, '▶ Start').click();
  await hit;
  expect(await state(page)).toMatchObject({ step: 'away', situation: 'serve', view: 'serve' });
  await page.waitForFunction(() => window.__sim!.state().step === 'over');
  await expect(page.locator('#practice .words')).toContainText('Bob’s serve is in blue.');
  // The next is left to fall.
  await button(page, 'Next ball').click();
  await page.waitForFunction(() => window.__sim!.state().step === 'over');
  await expect(page.locator('#practice .words')).toContainText('fell past your paddle');
  expect(errors).toEqual([]);
});

for (const [id, name, first] of [
  ['return', 'return', ['Return', 'Drive']],
  ['lob', 'lob', ['Lob', 'Dink', 'Drive']],
] as const)
  test(`E2E-18 the ${name} can be played, aimed deep from over the net`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = await open(page, `#learn/${id}/play`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Play the ${name}`);
    const shots = page.getByRole('group', { name: 'Shots' }).getByRole('button');
    await expect(shots).toHaveText([...first]);
    expect((await state(page)).view).toBe('aim');
    await page.waitForTimeout(500);
    const deep = await page.evaluate(() => window.__sim!.onScreen(-0.8, -5.8));
    await page.mouse.click(deep.x, deep.y);
    const aim = await page.evaluate(() => window.__sim!.aim()!);
    expect(aim.x).toBeCloseTo(-0.8, 0);
    expect(aim.z).toBeCloseTo(-5.8, 0);
    const hit = swing(page, '1');
    await button(page, '▶ Start').click();
    await hit;
    expect(await state(page)).toMatchObject({ step: 'away', situation: id, view: 'you' });
    await page.waitForFunction(() => window.__sim!.state().step === 'over');
    await expect(page.locator('#practice .words')).toContainText(`Bob’s ${name} is in blue.`);
    expect(errors).toEqual([]);
  });
