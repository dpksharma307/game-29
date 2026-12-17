import { expect, test, type Page } from '@playwright/test';
import { strategicBot } from '../../src/bots/strategic';
import type { Trump } from '../../src/engine/cards';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { recordToText } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { seededSource } from '../support/seeded';
import { overflow } from './support';

/** A save from the moment in which a bot has just asked and trump is this. */
function savedReveal(trump: Trump): string {
  const bots = { south: strategicBot, east: strategicBot, north: strategicBot, west: strategicBot };
  for (let seed = 1; seed < 20_000; seed++) {
    const runner = new MatchRunner({ settings: DEFAULT_SETTINGS, random: seededSource(seed), bots });
    runner.startDeal();
    while (runner.seatToAct) {
      const [event] = runner.playBot();
      if (event?.type !== 'trump-revealed') continue;
      if (event.trump === trump && event.seat !== 'south') return recordToText(runner.record);
      break;
    }
  }
  throw new Error('No such deal');
}

async function openReveal(page: Page, trump: Trump) {
  await page.goto('/');
  await page.evaluate(`localStorage.setItem('29.match', ${JSON.stringify(savedReveal(trump))})`);
  await page.reload();
}

for (const [trump, message] of [
  ['♥', 'Trump is hearts'],
  ['joker', 'Joker: no suit is trump'],
] as const) {
  test(`a coin reveals ${trump}, and nothing else gives it away first`, async ({ page }) => {
    await openReveal(page, trump);
    const reveal = page.locator('[data-reveal]');
    await expect(reveal).toContainText(message);
    await expect(reveal).toContainText(/(East|North|West) asked/);
    await expect(page.getByRole('definition').filter({ hasText: 'Revealing…' })).toBeVisible();
    await expect(page.getByText(/asks for trump…$/)).toBeVisible();
    expect(await overflow(page)).toEqual([0, 0]);

    await expect(reveal).toHaveCount(0);
    await expect(page.getByRole('definition').filter({ hasText: 'revealed' })).toBeVisible();
  });
}

test('the coin spins, unless the system asks for less motion', async ({ page }) => {
  const animations = () =>
    page.evaluate<number>(
      `document.querySelector('[data-reveal]').getAnimations({ subtree: true }).length`,
    );
  await openReveal(page, '♥');
  await expect(page.locator('[data-reveal]')).toBeVisible();
  expect(await animations()).toBe(0);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await expect(page.locator('[data-reveal]')).toBeVisible();
  expect(await animations()).toBe(4);
  // While it spins, the side with the result is blank.
  const color = await page.evaluate<string>(`{
    const [side] = document.querySelectorAll('[data-reveal] [data-joker]');
    for (const animation of side.getAnimations()) { animation.pause(); animation.currentTime = 400; }
    getComputedStyle(side).color;
  }`);
  expect(color).toBe('rgba(0, 0, 0, 0)');
});
