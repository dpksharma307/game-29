import { expect, test, type Page } from '@playwright/test';
import { strategicBot } from '../../src/bots/strategic';
import type { Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { recordToText } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from '../support/seeded';
import { collectErrors, openGame, overflow, overlaps, usable } from './support';

/** The development build, the only one that lets a tester choose a seat. */
const DEVELOPMENT = '/development';

const centre = async (page: Page, name: string) => {
  const seat = page.getByRole('list', { name: 'Card table' }).getByRole('listitem').filter({ hasText: name });
  const box = await seat.boundingBox();
  if (!box) throw new Error(`${name} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

for (const [you, right, partner, left] of [
  ['East', 'North', 'West', 'South'],
  ['North', 'West', 'South', 'East'],
  ['West', 'South', 'East', 'North'],
] as const) {
  test(`a deal can be played from ${you}, with the table turned`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await openGame(page, 3, [], `${DEVELOPMENT}/?seat=${you.toLowerCase()}`);
    const seats = page.getByRole('list', { name: 'Card table' }).getByRole('listitem');
    await expect(seats.filter({ hasText: you })).toContainText('You');
    await expect(seats.filter({ hasText: partner })).toContainText('Your partner');
    // On the player's turn nothing moves, so the places can be measured one by one.
    await usable(page).first().waitFor();
    const [bottom, east, top, west] = [
      await centre(page, you), await centre(page, right), await centre(page, partner), await centre(page, left),
    ];
    expect(top.y).toBeLessThan(east.y);
    expect(east.y).toBeLessThan(bottom.y);
    expect(west.y).toBeCloseTo(east.y, 0);
    expect(west.x).toBeLessThan(bottom.x);
    expect(bottom.x).toBeLessThan(east.x);
    await expect(page.getByRole('rowheader').first()).toContainText(`You and ${partner}`);

    const next = page.getByRole('button', { name: 'Next deal' });
    const places = new Map<string, string>();
    for (let clicks = 0; clicks < 100; clicks++) {
      await usable(page).first().waitFor();
      expect(await overflow(page)).toEqual([0, 0]);
      expect(await overlaps(page)).toEqual([]);
      for (const card of await page.locator('[data-from]').all()) {
        const label = await card.getByRole('img').getAttribute('aria-label');
        places.set(label?.split('played by ')[1] ?? '', (await card.getAttribute('data-from')) ?? '');
      }
      if (await next.isVisible()) break;
      await usable(page).first().click();
    }
    await expect(next).toBeVisible();
    expect(places.get(right)).toBe('right');
    expect(places.get(partner)).toBe('top');
    expect(places.get(left)).toBe('left');
    const log = await page.getByRole('log').getByRole('paragraph').allInnerTexts();
    expect(log.filter((text) => text.startsWith('You play '))).toHaveLength(8);
    expect(log.join(' ')).not.toContain(`${you} play`);

    await page.getByRole('button', { name: 'Last trick' }).click();
    await expect(page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'You' })).toHaveCount(1);
    await expect(page.getByRole('dialog').getByRole('listitem').filter({ hasText: you })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

/** A save of a match that this seat won or lost for its team with its own bid, in the last deal. */
function savedEnd(bidder: Seat, made: boolean): string {
  const bots = { south: strategicBot, east: strategicBot, north: strategicBot, west: strategicBot };
  for (let seed = 1; seed < 1000; seed++) {
    const runner = new MatchRunner({ settings: DEFAULT_SETTINGS, random: seededSource(seed), bots });
    while (!runner.view('south').matchWinner) {
      runner.startDeal();
      while (runner.seatToAct) runner.playBot();
    }
    const stage = runner.view('south').deal?.stage;
    if (stage?.name !== 'finished' || stage.bidder !== bidder) continue;
    if ((stage.outcome === 'made') === made) return recordToText(runner.record);
  }
  throw new Error('No such match');
}

for (const [bidder, made, title, bid] of [
  ['west', true, 'You and East win the match!', /^\d+ by you$/],
  ['west', false, 'South and North win the match.', /^\d+ by you$/],
  ['south', true, 'South and North win the match.', /^\d+ by South$/],
] as const) {
  test(`West sees the end of a match that ${bidder} ${made ? 'made' : 'failed'}`, async ({ page }) => {
    await page.goto(`${DEVELOPMENT}/?seat=west`);
    const save = savedEnd(bidder, made);
    await page.evaluate(`localStorage.setItem('29.match', ${JSON.stringify(save)})`);
    await page.reload();
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('definition').first()).toHaveText(bid);
    // East and West keep the diamonds and clubs, also when they come first (MATCH-6).
    const sixes = await page.locator('[data-six]').all();
    const suits = await Promise.all(sixes.map((six) => six.getAttribute('data-six')));
    expect(suits).toEqual(['♦', '♣', '♥', '♠']);
    expect(await overflow(page)).toEqual([0, 0]);
  });
}

test('the published game ignores a seat in the address', async ({ page }) => {
  await openGame(page, 3, [], '/?seat=west');
  const seats = page.getByRole('list', { name: 'Card table' }).getByRole('listitem');
  await expect(seats.filter({ hasText: 'South' })).toContainText('You');
  await expect(seats.filter({ hasText: 'West' })).toContainText('Opponent');
});
