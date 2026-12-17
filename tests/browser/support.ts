import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** Opens the game with repeatable random numbers and timers that run 50 times faster. */
export async function openGame(
  page: Page,
  seed: number,
  settings: readonly string[] = [],
  address = '/',
) {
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
  await page.goto(address);
  for (const name of settings) await choose(page, name);
  await page.getByRole('button', { name: /^(Start match|Play with computer)$/ }).click();
}

/** Chooses a house rule: "17", or "Doubling: On" where the name alone is not enough. */
export async function choose(page: Page, choice: string) {
  const [name = '', group] = choice.split(': ').reverse();
  const within = group ? page.getByRole('group', { name: group }) : page;
  await within.getByRole('radio', { name, exact: true }).check();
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

/** Pairs of buttons, seats and table cards that lie over each other. There should be none. */
export const overlaps = (page: Page) =>
  page.evaluate<string[]>(`{
    const boxes = [...document.querySelectorAll('main button, main li, [aria-label="Current trick"] [role=img], main table, main dl')]
      .filter((element) => !element.closest('dialog'))
      .map((element) => ({
        name: element.getAttribute('aria-label') ?? element.innerText.replaceAll('\\n', ' '),
        box: element.getBoundingClientRect(),
      }));
    boxes.flatMap((a, index) =>
      boxes.slice(index + 1)
        .filter((b) =>
          Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 0.5 &&
          Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 0.5)
        .map((b) => a.name + ' / ' + b.name));
  }`);

/** Breaches of WCAG 2 A and AA, each with the elements concerned. */
export async function breaches(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' | ')}`);
}
