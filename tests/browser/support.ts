import type { Page } from '@playwright/test';

/** Opens the game with repeatable random numbers and timers that run 50 times faster. */
export async function openGame(page: Page, seed: number, settings: readonly string[] = []) {
  await page.addInitScript(`{
    let state = ${String(seed)};
    crypto.getRandomValues = (array) => {
      for (let i = 0; i < array.length; i++) {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        array[i] = (t ^ (t >>> 14)) >>> 0;
      }
      return array;
    };
    const realSetTimeout = window.setTimeout.bind(window);
    window.setTimeout = (run, delay = 0, ...rest) => realSetTimeout(run, delay / 50, ...rest);
  }`);
  await page.goto('/');
  for (const name of settings) await page.getByRole('radio', { name, exact: true }).check();
  await page.getByRole('button', { name: 'Start match' }).click();
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Everything that moves the game on, so not the button for the last trick. */
export const usable = (page: Page) =>
  page.locator('button:not([aria-disabled="true"]):not([aria-haspopup]):not(dialog button)');

/** How far the page is larger than the screen, sideways and down. */
export const overflow = (page: Page) =>
  page.evaluate<[number, number]>(`{
    const page = document.documentElement;
    [page.scrollWidth - page.clientWidth, page.scrollHeight - page.clientHeight];
  }`);

/** Clicks the first usable button until `stop` says so. */
export async function playUntil(page: Page, stop: () => Promise<boolean>) {
  for (let clicks = 0; clicks < 400; clicks++) {
    await usable(page).first().waitFor();
    if (await stop()) return;
    await usable(page).first().click();
  }
  throw new Error('It never happened');
}
