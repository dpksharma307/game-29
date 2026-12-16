import { expect, test } from '@playwright/test';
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
