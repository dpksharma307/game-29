import { expect, test, type Page } from '@playwright/test';
import { strategicBot } from '../../src/bots/strategic';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { recordToText } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from '../support/seeded';
import { choose, collectErrors, openGame, overflow, playUntil, usable } from './support';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const hand = (page: Page) => page.getByRole('group', { name: 'Your hand' }).getByRole('button');
const table = (page: Page) => page.getByRole('group', { name: 'Current trick' }).getByRole('img');

/** Everything on the table as text, with the names of the cards. */
async function screen(page: Page) {
  const images = await page.getByRole('img').all();
  const names = await Promise.all(images.map((image) => image.getAttribute('aria-label')));
  return { text: await page.locator('main').innerText(), names };
}

const moments: [name: string, reached: (page: Page) => Promise<boolean>][] = [
  ['during the auction', (page) => button(page, 'Pass').isVisible()],
  ['while choosing trump', (page) => button(page, 'Choose Joker').isVisible()],
  ['in the middle of a trick', async (page) => (await table(page).count()) >= 2],
  ['on the result of a deal', (page) => button(page, 'Next deal').isVisible()],
];

for (const [name, reached] of moments) {
  test(`a reload ${name} changes nothing`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await openGame(page, 5);
    // Win an auction now and then, so that South chooses trump.
    for (let clicks = 0; clicks < 400; clicks++) {
      await usable(page).first().waitFor();
      if (await reached(page)) break;
      const bid = button(page, /^Bid /).first();
      await ((await bid.isVisible()) ? bid : usable(page).first()).click();
    }
    expect(await reached(page)).toBe(true);
    const before = await screen(page);
    if (name !== 'on the result of a deal') expect(before.names.length).toBeGreaterThan(0);
    await page.reload();
    await expect(usable(page).first()).toBeVisible();
    expect(await screen(page)).toEqual(before);
    // And the match goes on.
    await usable(page).first().click();
    expect(errors).toEqual([]);
  });
}

test('a damaged save is explained, and a new match can start', async ({ page }) => {
  const errors = collectErrors(page);
  await openGame(page, 3);
  await expect(hand(page)).toHaveCount(4);
  // While a panel is open nobody plays, so nothing is saved over the damage.
  await button(page, 'Rules').click();
  await page.evaluate(`localStorage.setItem('29.match', '{"version":2,"steps":[{}]}')`);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('could not be read');
  expect(await overflow(page)).toEqual([0, 0]);
  await button(page, 'Start match').click();
  await expect(hand(page)).toHaveCount(4);
  await page.reload();
  await expect(hand(page)).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('without storage the game says so and still plays', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(`Object.defineProperty(window, 'localStorage', {
    get() { throw new Error('blocked'); },
  })`);
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('does not allow saving');
  expect(await overflow(page)).toEqual([0, 0]);
  await button(page, 'Start match').click();
  await expect(hand(page)).toHaveCount(4);
  await button(page, 'Rules').click();
  await expect(page.getByRole('dialog')).toContainText('not being saved');
  expect(errors).toEqual([]);
});

test('the settings are used, shown and remembered, and the match can be left', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '17' }).check();
  await page.getByRole('radio', { name: 'Clockwise', exact: true }).check();
  await choose(page, 'Last-trick point: On');
  await choose(page, 'Doubling: On');
  expect(await overflow(page)).toEqual([0, 0]);
  await button(page, 'Start match').click();
  await button(page, 'Rules').click();
  const dialog = page.getByRole('dialog', { name: 'Rules' });
  for (const text of ['Minimum bid: 17', 'Direction: clockwise', 'Last-trick point: on', '29 points', 'Doubling: on', 'may then redouble']) {
    await expect(dialog).toContainText(text);
  }

  await dialog.getByRole('button', { name: 'Leave this match' }).click();
  await dialog.getByRole('button', { name: 'No, stay' }).click();
  await dialog.getByRole('button', { name: 'Leave this match' }).click();
  await dialog.getByRole('button', { name: 'Yes, leave' }).click();
  for (const name of ['17', 'Clockwise']) {
    await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
  }
  for (const name of ['Last-trick point', 'Doubling']) {
    await expect(page.getByRole('group', { name }).getByRole('radio', { name: 'On' })).toBeChecked();
  }
  // The match is gone, so a reload does not bring it back.
  await page.reload();
  await expect(button(page, 'Start match')).toBeVisible();
});

test('asking for trump when it is not allowed explains why', async ({ page }) => {
  test.setTimeout(60_000);
  await openGame(page, 3);
  const ask = button(page, 'Ask for trump');
  const dimmedAsk = ask.and(page.locator('[aria-disabled="true"]'));
  const seen = new Set<string>();
  await playUntil(page, async () => {
    if (!(await dimmedAsk.isVisible())) return false;
    const leading = (await table(page).count()) === 0;
    // Playwright waits for such buttons to be enabled, so it has to be told not to.
    await dimmedAsk.click({ force: true });
    await expect(page.getByRole('alert')).toHaveText(
      leading
        ? 'You cannot ask for trump when you are leading the trick.'
        : 'You can ask for trump only when you cannot follow suit.',
    );
    seen.add(leading ? 'MSG-4' : 'MSG-3');
    return seen.size === 2;
  });
});

test('nobody plays while a panel is open', async ({ page }) => {
  test.setTimeout(60_000);
  await openGame(page, 3);
  const log = page.getByRole('log');
  await playUntil(page, async () => (await hand(page).count()) === 8);
  // South plays a card, and the panel opens before the others have answered.
  await usable(page).first().click();
  await button(page, 'Rules').click();
  const before = await log.textContent();
  await page.waitForTimeout(500); // About 35 pauses of a bot at this speed.
  expect(await log.textContent()).toBe(before);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(usable(page).first()).toBeVisible();
});

/** A save in which South may choose between every bid from 16 to 29. */
function savedWideAuction(): string {
  for (let seed = 1; seed < 1000; seed++) {
    const runner = new MatchRunner({
      settings: { minimumBid: 16, direction: 'counter-clockwise', lastTrickPoint: true, matchLength: 6, doubling: false, turnTime: 30 },
      random: seededSource(seed),
      bots: { east: strategicBot, north: strategicBot, west: strategicBot },
    });
    runner.startDeal();
    if (runner.seatToAct === 'south') return recordToText(runner.record);
  }
  throw new Error('No such deal');
}

test('with every point and the lowest bid, the auction still fits', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(`localStorage.setItem('29.match', ${JSON.stringify(savedWideAuction())})`);
  await page.reload();
  await expect(button(page, 'Bid 16')).toBeVisible();
  await expect(button(page, 'Bid 29')).toBeVisible();
  await expect(button(page, /^Bid /)).toHaveCount(14);
  expect(await overflow(page)).toEqual([0, 0]);
});

/** A save in which East has declared a pair that changed the target, and South is to play. */
function savedPair(): { text: string; target: string } {
  for (let seed = 1; seed < 5000; seed++) {
    const bots = { south: strategicBot, east: strategicBot, north: strategicBot, west: strategicBot };
    const runner = new MatchRunner({ settings: DEFAULT_SETTINGS, random: seededSource(seed), bots });
    runner.startDeal();
    while (runner.seatToAct) {
      const stage = runner.view('south').deal?.stage;
      if (
        stage?.name === 'playing' &&
        stage.pairDeclaredBy === 'east' &&
        stage.target !== stage.bid &&
        runner.seatToAct === 'south'
      ) {
        const target = `${String(stage.target)} (was ${String(stage.bid)})`;
        return { text: recordToText(runner.record), target };
      }
      runner.playBot();
    }
  }
  throw new Error('No such deal');
}

test('a declared pair stays visible, with the old target', async ({ page }) => {
  const { text, target } = savedPair();
  await page.goto('/');
  await page.evaluate(`localStorage.setItem('29.match', ${JSON.stringify(text)})`);
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'East' }).first()).toContainText('Pair');
  await expect(page.getByRole('definition').filter({ hasText: target })).toBeVisible();
  expect(await overflow(page)).toEqual([0, 0]);
});
