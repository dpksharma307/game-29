import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, openGame, playUntil, usable } from './support';

const button = (page: Page, name: string) => page.getByRole('button', { name });

test('a whole match can be played with Tab and Enter only', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard');
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await openGame(page, 3);
  const focused = page.locator(':focus');
  const moves = page.getByRole('group', { name: 'Your move' });

  for (let actions = 0; actions < 3000; actions++) {
    await usable(page).first().waitFor();
    if (await button(page, 'New match').isVisible()) break;
    // Focus was not lost, so the next button is only a few presses away.
    await expect(focused.and(moves).or(moves.locator(':focus'))).toHaveCount(1);
    let presses = 0;
    while ((await focused.and(usable(page)).count()) === 0) {
      expect(++presses, 'presses of Tab').toBeLessThan(12);
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: /win the match/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('every event is announced once, in words', async ({ page }) => {
  test.setTimeout(60_000);
  await openGame(page, 3);
  const entries = page.getByRole('log').getByRole('paragraph');
  // South's turn is announced too.
  await usable(page).first().waitFor();
  await expect(page.getByRole('status')).toHaveText(/^(Your turn|You won the auction)/);

  await playUntil(page, () => button(page, 'Next deal').isVisible());
  const texts = await entries.allInnerTexts();
  expect(texts.join(' ')).not.toMatch(/[♠♥♦♣]/);
  const count = (pattern: RegExp) => texts.filter((text) => pattern.test(text)).length;
  expect(count(/^(You play|East plays|North plays|West plays) (\d+|Jack|Queen|King|Ace) of \w+\.$/)).toBe(32);
  expect(count(/the trick, worth/)).toBe(8);
  expect(count(/the auction at/)).toBe(1);
  expect(count(/^(Bid made|Bid failed|Nobody asked)/)).toBe(1);
});

test('cards on the table say who played them', async ({ page }) => {
  await openGame(page, 3);
  const played = page.getByRole('group', { name: 'Current trick' }).getByRole('img');
  await playUntil(page, async () => (await played.count()) > 0);
  await expect(played.first()).toHaveAccessibleName(/ of \w+, played by (You|East|North|West)$/);
});

/** Breaches of WCAG 2 A and AA, each with the elements concerned. */
async function breaches(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' | ')}`);
}

test('contrast and names meet WCAG AA on every screen', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  expect(await breaches(page), 'start screen').toEqual([]);

  await openGame(page, 5);
  await usable(page).first().waitFor();
  expect(await breaches(page), 'auction').toEqual([]);

  const cards = page.getByRole('group', { name: 'Current trick' }).getByRole('img');
  await playUntil(page, async () => (await cards.count()) >= 2);
  expect(await breaches(page), 'play').toEqual([]);

  await playUntil(page, () => button(page, 'Next deal').isVisible());
  expect(await breaches(page), 'result').toEqual([]);
  for (const name of ['Rules', 'Last trick']) {
    await button(page, name).click();
    expect(await breaches(page), name).toEqual([]);
    await button(page, 'Close').click();
  }
});

test('cards move in, unless the system asks for less motion', async ({ page }) => {
  await openGame(page, 3);
  const played = page.locator('[data-from]');
  await playUntil(page, async () => (await played.count()) > 0);
  await expect(played.first()).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(played.first()).not.toHaveCSS('animation-name', 'none');
});
