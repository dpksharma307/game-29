import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { choose, collectErrors } from './support';

/** The only build in these tests that knows a table server. */
export const HOME = '/development/';

export interface Friend {
  name: string;
  context: BrowserContext;
  page: Page;
  errors: string[];
}

/** A friend with a device of their own. */
export async function newFriend(browser: Browser, name: string, options = {}): Promise<Friend> {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  return { name, context, page, errors: collectErrors(page) };
}

/** Creates a table and returns its link. */
export async function createTable({ page, name }: Friend, choices: readonly string[] = []) {
  await page.goto(HOME);
  await page.getByRole('button', { name: 'Play with friends' }).click();
  await page.getByLabel('Your name').fill(name);
  for (const choice of choices) await choose(page, choice);
  await page.getByRole('button', { name: 'Create table' }).click();
  await expect(page.getByRole('heading', { name: 'Your table' })).toBeVisible();
  expect(page.url()).toMatch(/#table=[0-9a-f]{64}$/);
  return page.url();
}

export async function join({ page, name }: Friend, link: string, seat: string) {
  await page.goto(link);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: `Sit here, ${seat}` }).click();
  await expect(page.getByText(`${name} (you)`)).toBeVisible();
}

/** What a player can press now, apart from panels and buttons that wait. */
export const choices = (page: Page) =>
  page
    .locator('[aria-label="Your move"] button:not([aria-disabled="true"]):not([data-dimmed="true"])')
    .filter({ hasNotText: /Ready|Play again|Leave table/ });

/**
 * Everyone presses their first button whenever they can, until `stop` says so.
 * Pages are asked one after another, so nobody waits for someone else's turn.
 */
export async function playTogether(friends: readonly Friend[], stop: () => Promise<boolean>) {
  let lastPlayed = Date.now();
  for (let rounds = 0; rounds < 20_000; rounds++) {
    if (await stop()) {
      // A button stays until the server has answered, so see whether this moment lasts.
      await friends[0]?.page.waitForTimeout(250);
      if (await stop()) return;
    }
    let hasPlayed = false;
    for (const { page } of friends) {
      // Apart, because a click on the last card would otherwise end on the button that follows it.
      const move = choices(page).first();
      const hasMove = (await move.count()) > 0;
      const first = hasMove ? move : page.getByRole('button', { name: 'Ready' });
      if ((await first.count()) === 0) continue;
      // The deal may have ended since `stop` was asked, and this could be what it waits for.
      if (!hasMove && (await stop())) break;
      // It may go at any moment, for example when 15 seconds are over.
      await first.click({ timeout: 1000 }).catch(() => undefined);
      hasPlayed = true;
    }
    if (hasPlayed) lastPlayed = Date.now();
    // Longer than any wait in these tests, such as 60 seconds that take 20.
    if (Date.now() - lastPlayed > 45_000) {
      const screens = await Promise.all(
        friends.map(async ({ page, name }) => `${name}: ${(await page.locator('body').innerText()).replace(/\s+/g, ' ')}`),
      );
      throw new Error(`Nothing has happened for 45 seconds.\n${screens.join('\n')}`);
    }
    if (!hasPlayed) await friends[0]?.page.waitForTimeout(20);
  }
  throw new Error('It never happened');
}

export const isOver = (friend: Friend) => () =>
  friend.page.getByRole('heading', { name: /win the match/ }).isVisible();
