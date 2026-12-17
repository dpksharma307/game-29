import { expect, test, type Locator } from '@playwright/test';
import { collectErrors, openGame, overflow, overlaps, usable } from './support';

test('a whole match can be played through the screen', async ({ page }, { project }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  // The phone also plays with the most bids there can be, which need the most room.
  await openGame(page, 3, project.name === 'phone' ? ['16', 'Last-trick point: On', 'Doubling: On'] : []);

  const seen = new Set<string>();
  const newMatch = page.getByRole('button', { name: 'New match' });
  let clicks = 0;
  let name = 'the start';
  for (; clicks < 3000; clicks++) {
    // Whatever the first usable button is: pass, a trump suit, a card or the next deal.
    const button = usable(page).first();
    await expect(button).toBeVisible();

    // Nothing may need scrolling, in either direction.
    expect(await overflow(page), `after "${name}"`).toEqual([0, 0]);
    expect(await overlaps(page), `after "${name}"`).toEqual([]);
    if (await newMatch.isVisible()) break;

    name = (await button.getAttribute('aria-label')) ?? (await button.innerText());
    seen.add(name.replace(/^Choose .*/, 'Choose'));
    // Bid now and then, so that South is sometimes the bidder.
    const bid = page.getByRole('button', { name: /^Bid / }).first();
    const chosen = name === 'Pass' && clicks % 3 === 0 ? bid : button;
    // The phone is played by touch.
    await (project.name === 'phone' ? chosen.tap() : chosen.click());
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
  expect(seen.has('Double')).toBe(project.name === 'phone');

  await newMatch.click();
  await page.getByRole('button', { name: 'Start match' }).click();
  await expect(page.getByRole('cell', { name: /^[+-]6$/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Your hand' }).getByRole('button')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('an illegal card explains itself and is not played', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await openGame(page, 3);
  const hand = page.getByRole('group', { name: 'Your hand' }).getByRole('button');
  const dimmed = hand.and(page.locator('[data-dimmed="true"]'));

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
    // Every card lies in a place of its own.
    const boxes = await Promise.all(
      (await dialog.getByRole('img').all()).map((card) => card.boundingBox()),
    );
    const places = boxes.map((box) => `${String(box?.x)}, ${String(box?.y)}`);
    expect(new Set(places).size).toBe(4);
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
