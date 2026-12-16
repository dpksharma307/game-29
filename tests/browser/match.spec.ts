import { expect, test, type Locator, type Page } from '@playwright/test';

/** Opens the game with repeatable random numbers and timers that run 50 times faster. */
async function openGame(page: Page, seed: number) {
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
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Everything that moves the game on, so not the button for the last trick. */
const usable = (page: Page) =>
  page.locator('button:not([aria-disabled="true"]):not([aria-haspopup]):not(dialog button)');

test('a whole match can be played through the screen', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await openGame(page, 3);

  const seen = new Set<string>();
  const newMatch = page.getByRole('button', { name: 'New match' });
  let clicks = 0;
  let name = 'the start';
  for (; clicks < 3000; clicks++) {
    // Whatever the first usable button is: pass, a trump suit, a card or the next deal.
    const button = usable(page).first();
    await expect(button).toBeVisible();

    // Nothing may need scrolling, in either direction.
    const overflow = await page.evaluate<[number, number]>(`{
      const page = document.documentElement;
      [page.scrollWidth - page.clientWidth, page.scrollHeight - page.clientHeight];
    }`);
    expect(overflow, `after "${name}"`).toEqual([0, 0]);
    if (await newMatch.isVisible()) break;

    name = (await button.getAttribute('aria-label')) ?? (await button.innerText());
    seen.add(name.replace(/^Choose .*/, 'Choose'));
    // Bid now and then, so that South is sometimes the bidder.
    const bid = page.getByRole('button', { name: /^Bid / }).first();
    await (name === 'Pass' && clicks % 3 === 0 ? bid : button).click();
  }

  await expect(page.getByRole('heading', { name: /win the match/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: /^[+-]6$/ })).toHaveCount(1);
  // One of the four sixes is fully uncovered (MATCH-5).
  const sixes = await page.locator('[data-six]').all();
  const uncovered = await Promise.all(
    sixes.map((six) => six.locator('[data-uncovered="true"]').count()),
  );
  expect(uncovered.filter((count) => count === 6)).toHaveLength(1);
  for (const name of ['Pass', 'Choose', 'Ask for trump', 'Next deal']) expect(seen).toContain(name);

  await newMatch.click();
  await expect(page.getByRole('cell', { name: /^[+-]6$/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Your hand' }).getByRole('button')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('an illegal card explains itself and is not played', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await openGame(page, 3);
  const hand = page.getByRole('group', { name: 'Your hand' }).getByRole('button');
  const dimmed = page.locator('button[data-dimmed="true"]');

  for (let clicks = 0; clicks < 200; clicks++) {
    await expect(usable(page).first()).toBeVisible();
    if ((await dimmed.count()) > 0) break;
    await usable(page).first().click();
  }

  const cards = await hand.count();
  // Playwright waits for such buttons to be enabled, so it has to be told not to.
  await dimmed.first().click({ force: true });
  await expect(page.getByRole('alert')).toHaveText(/^You must follow suit: you still have a [♠♥♦♣]\.$/);
  await expect(hand).toHaveCount(cards);

  // A legal card is accepted, and the message goes away.
  await hand.and(usable(page)).first().click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the four cards of a trick each lie in front of their player', async ({ page }) => {
  test.setTimeout(60_000);
  await openGame(page, 3);
  const played = page.getByRole('group', { name: 'Current trick' }).getByRole('img');
  for (let clicks = 0; clicks < 200; clicks++) {
    await expect(usable(page).first()).toBeVisible();
    if ((await played.count()) === 3) break;
    await usable(page).first().click();
  }
  // Three cards lie on the table and it is South's turn.
  await expect(played).toHaveCount(3);
  const centre = async (locator: Locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error('Not visible');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const points = await Promise.all((await played.all()).map(centre));
  const byX = points.toSorted((a, b) => a.x - b.x);
  const [west, north, east] = byX;
  if (!west || !north || !east) throw new Error('Cards are missing');
  expect(north.x - west.x).toBeGreaterThan(40);
  expect(east.x - north.x).toBeGreaterThan(40);
  expect(west.y - north.y).toBeGreaterThan(40);
  expect(east.y).toBeCloseTo(west.y, 0);
});

test('the whole hand is on the screen without scrolling', async ({ page }) => {
  await openGame(page, 3);
  await expect(usable(page).first()).toBeVisible();
  for (const card of await page.getByRole('group', { name: 'Your hand' }).getByRole('img').all()) {
    await expect(card).toBeInViewport({ ratio: 1 });
  }
});

test('the last trick can be viewed during play and in the next auction', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await openGame(page, 3);
  const open = page.getByRole('button', { name: 'Last trick' });
  const dialog = page.getByRole('dialog', { name: 'Last trick' });
  const look = async () => {
    await open.click();
    await expect(dialog.getByRole('img')).toHaveCount(4);
    await expect(dialog.getByText(/^(You|East|North|West) won it\.$/)).toBeVisible();
    const cards = await dialog.getByRole('listitem').allInnerTexts();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    return cards;
  };

  await expect(usable(page).first()).toBeVisible();
  await expect(open).toHaveCount(0);
  for (let clicks = 0; clicks < 200 && (await open.count()) === 0; clicks++) {
    await usable(page).first().click();
    await expect(usable(page).first()).toBeVisible();
  }
  await look();

  const next = page.getByRole('button', { name: 'Next deal' });
  for (let clicks = 0; clicks < 200 && !(await next.isVisible()); clicks++) {
    await usable(page).first().click();
    await expect(usable(page).first()).toBeVisible();
  }
  const last = await look();
  await next.click();
  await expect(page.getByRole('group', { name: 'Your hand' }).getByRole('button')).toHaveCount(4);
  expect(await look()).toEqual(last);
  expect(errors).toEqual([]);
});
