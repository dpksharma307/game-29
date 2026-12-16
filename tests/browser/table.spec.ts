import { expect, test, type Locator } from '@playwright/test';

async function centre(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The seat is not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('shows four named seats in their places', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Start match' }).click();
  const seats = page.getByRole('list', { name: 'Card table' }).getByRole('listitem');
  await expect(seats).toHaveCount(4);

  const seat = (name: string) => seats.filter({ hasText: name });
  await expect(seat('South')).toContainText('You');
  await expect(seat('North')).toContainText('Your partner');

  const south = await centre(seat('South'));
  const east = await centre(seat('East'));
  const north = await centre(seat('North'));
  const west = await centre(seat('West'));
  expect(north.y).toBeLessThan(east.y);
  expect(east.y).toBeLessThan(south.y);
  expect(west.y).toBeCloseTo(east.y, 0);
  expect(west.x).toBeLessThan(south.x);
  expect(south.x).toBeLessThan(east.x);
  expect(north.x).toBeCloseTo(south.x, 0);

  expect(errors).toEqual([]);
});

test('does not scroll sideways', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start match' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(4);
  const width = await page.evaluate<number>('document.documentElement.scrollWidth');
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});
