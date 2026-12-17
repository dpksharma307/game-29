import { expect, test } from '@playwright/test';
import { choices, createTable, isOver, join, newFriend, playTogether, type Friend } from './friends-support';
import { breaches, choose, overflow, overlaps } from './support';

test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close();
});

const NAMES = ['Asha', 'Wwwwwwwwwwww', 'Mmmm Mmmmmmm', 'Dev'];

const check = async ({ page }: Friend) => {
  expect(await breaches(page)).toEqual([]);
  expect(await overflow(page)).toEqual([0, 0]);
};

test('the host ends a match, removes a player, changes the rules, and starts again with the same link', async ({ browser }, { project }) => {
  test.setTimeout(240_000);
  const { viewport } = project.use;
  const friends = await Promise.all(NAMES.map((name) => newFriend(browser, name, { viewport })));
  const [asha, ben, mary, dev] = friends;
  if (!asha || !ben || !mary || !dev) throw new Error('Nobody came');
  const link = await createTable(asha, ['60 seconds']);
  await join(ben, link, 'East');
  await join(mary, link, 'North');
  await join(dev, link, 'West');
  await check(asha);
  // Only the host is offered any of it.
  await expect(ben.page.getByRole('button', { name: 'Manage table' })).toHaveCount(0);
  await asha.page.getByRole('button', { name: 'Start match' }).click();
  let turns = 0;
  await playTogether(friends, () => Promise.resolve(turns++ > 12));

  const rules = ({ page }: Friend) => page.getByRole('dialog', { name: 'Rules' });
  await ben.page.getByRole('button', { name: 'Rules' }).click();
  await expect(rules(ben).getByRole('button', { name: /^(End|Remove)/ })).toHaveCount(0);
  await ben.page.getByRole('button', { name: 'Close' }).click();

  // During the match, a bot takes the seat of a removed player. Nothing happens without the yes.
  await asha.page.getByRole('button', { name: 'Rules' }).press('Enter');
  await rules(asha).getByRole('button', { name: 'Remove Dev' }).press('Enter');
  expect(await breaches(asha.page)).toEqual([]);
  await rules(asha).getByRole('button', { name: 'No', exact: true }).press('Enter');
  await rules(asha).getByRole('button', { name: 'End match for everyone' }).press('Enter');
  await rules(asha).getByRole('button', { name: 'No, play on' }).press('Enter');
  await expect(ben.page.getByRole('list', { name: 'Card table' })).toBeVisible();
  await expect(dev.page.getByRole('list', { name: 'Card table' })).toBeVisible();
  await rules(asha).getByRole('button', { name: 'Remove Dev' }).press('Enter');
  await rules(asha).getByRole('button', { name: 'Yes, remove' }).press('Enter');
  await expect(dev.page.getByText('The host has removed you from this table.')).toBeVisible();
  await check(dev);
  await expect(ben.page.getByRole('listitem').filter({ hasText: 'West' })).toContainText('Bot');
  await asha.page.getByRole('button', { name: 'Close' }).click();
  turns = 0;
  await playTogether([asha, ben, mary], () => Promise.resolve(turns++ > 8));
  expect(await overlaps(asha.page)).toEqual([]);

  await asha.page.getByRole('button', { name: 'Rules' }).click();
  await rules(asha).getByRole('button', { name: 'End match for everyone' }).click();
  await rules(asha).getByRole('button', { name: 'Yes, end it' }).click();
  await expect(asha.page.getByText('You have ended the match.')).toBeVisible();
  for (const friend of [ben, mary]) {
    await expect(friend.page.getByRole('heading', { name: 'Your table' })).toBeVisible();
    await expect(friend.page.getByText('Asha has ended the match.')).toBeVisible();
    await check(friend);
  }
  await check(asha);
  await dev.page.goto('about:blank');
  await dev.page.goto(link);
  await expect(dev.page.getByText('The host has removed you from this table.')).toBeVisible();

  // Removing in the waiting room, and someone new with the same link.
  await asha.page.getByRole('button', { name: 'Manage table' }).click();
  await check(asha);
  await asha.page.getByRole('button', { name: `Remove ${ben.name}` }).click();
  await check(asha);
  await asha.page.getByRole('button', { name: 'No', exact: true }).click();
  await expect(ben.page.getByRole('heading', { name: 'Your table' })).toBeVisible();
  await asha.page.getByRole('button', { name: `Remove ${ben.name}` }).click();
  await asha.page.getByRole('button', { name: 'Yes, remove' }).click();
  await expect(ben.page.getByText('The host has removed you from this table.')).toBeVisible();
  await asha.page.getByRole('button', { name: 'Back' }).click();
  const eva = await newFriend(browser, 'Eva', { viewport });
  await join(eva, link, 'East');

  await asha.page.getByRole('button', { name: 'Manage table' }).click();
  await asha.page.getByRole('button', { name: 'Change house rules' }).click();
  await check(asha);
  await choose(asha.page, '17');
  await asha.page.getByRole('button', { name: 'Back without changes' }).click();
  await expect(asha.page.getByText(/minimum bid 16/)).toBeVisible();
  await asha.page.getByRole('button', { name: 'Manage table' }).click();
  await asha.page.getByRole('button', { name: 'Change house rules' }).click();
  await choose(asha.page, '17');
  await choose(asha.page, 'Doubling: On');
  await asha.page.getByRole('button', { name: 'Use these rules' }).click();
  for (const { page } of [asha, mary, eva]) await expect(page.getByText(/minimum bid 17.*doubling on/)).toBeVisible();

  await asha.page.getByRole('button', { name: 'Start with 1 bot' }).click();
  for (const { page } of [asha, mary, eva]) await page.getByRole('list', { name: 'Card table' }).waitFor();
  const players = [asha, mary, eva];
  await playTogether(players, async () => (await asha.page.getByRole('button', { name: 'Ready' }).isVisible()) || (await isOver(asha)()));
  expect(await choices(asha.page).count()).toBe(0);
  expect([...friends, eva].flatMap(({ errors }) => errors)).toEqual([]);
});

test('after a finished match the host can bring everyone back to the waiting room', async ({ browser }) => {
  test.setTimeout(240_000);
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  const link = await createTable(asha);
  await join(ben, link, 'North');
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  await playTogether([asha, ben], isOver(asha));
  await asha.page.getByRole('button', { name: 'Rules' }).click();
  await asha.page.getByRole('button', { name: 'End match for everyone' }).click();
  await expect(asha.page.getByText(/counts for nobody/)).toHaveCount(0);
  await asha.page.getByRole('button', { name: 'Yes, end it' }).click();
  await expect(ben.page.getByRole('heading', { name: 'Your table' })).toBeVisible();
  await ben.page.getByRole('button', { name: 'Move here, East' }).click();
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  await expect(asha.page.getByRole('listitem').filter({ hasText: 'Ben, East' })).toBeVisible();
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});
