import { expect, test } from '@playwright/test';
import { createTable, newFriend, playTogether } from './friends-support';
import { collectErrors, openGame, playUntil } from './support';

test('a deal can be played, saved and followed by another', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await openGame(page, 3);
  const hand = page.getByRole('group', { name: 'Your hand' }).getByRole('button');
  const next = page.getByRole('button', { name: 'Next deal' });

  await playUntil(page, async () => (await hand.count()) === 5);
  await page.reload();
  await expect(hand).toHaveCount(5);

  await page.getByRole('button', { name: 'Last trick' }).click();
  await expect(page.getByRole('dialog').getByRole('img')).toHaveCount(4);
  await page.keyboard.press('Escape');

  await playUntil(page, () => next.isVisible());
  await next.click();
  await expect(hand).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('a table for friends can be created, played and reloaded', async ({ browser }) => {
  test.setTimeout(120_000);
  const asha = await newFriend(browser, 'Asha');
  await createTable(asha);
  await asha.page.getByRole('button', { name: 'Start with 3 bots' }).click();
  const ready = asha.page.getByRole('button', { name: 'Ready' });
  await playTogether([asha], () => ready.isVisible());
  await asha.page.reload();
  await expect(asha.page.getByRole('listitem').filter({ hasText: 'Asha, South' })).toContainText('You');
  // React starts every screen twice while developing, so the first connection is given up.
  const other = asha.errors.filter((text) => !text.includes('closed before the connection is established'));
  expect(other).toEqual([]);
});
