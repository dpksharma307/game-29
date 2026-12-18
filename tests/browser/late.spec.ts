import { expect, test } from '@playwright/test';
import { createTable, isOver, join, newFriend, playTogether, type Friend } from './friends-support';
import { breaches, overflow, overlaps } from './support';

test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close();
});

const check = async ({ page }: Friend) => {
  expect(await breaches(page)).toEqual([]);
  expect(await overflow(page)).toEqual([0, 0]);
};

test('JOIN-1 to WATCH-7: someone takes over a bot, someone else watches, and the host sends them away', async ({ browser }, { project }) => {
  test.setTimeout(300_000);
  const { viewport } = project.use;
  const [asha, ben, eva, fay] = await Promise.all(
    ['Asha', 'Wwwwwwwwwwww', 'Eva', 'Mmmm Mmmmmmm'].map((name) => newFriend(browser, name, { viewport })),
  );
  if (!asha || !ben || !eva || !fay) throw new Error('Nobody came');
  const link = await createTable(asha);
  await join(ben, link, 'North');
  await asha.page.getByRole('button', { name: 'Start with 2 bots' }).click();
  let turns = 0;
  await playTogether([asha, ben], () => Promise.resolve(turns++ > 6));

  // Eva takes East, and sees nothing of its cards until the next deal.
  await eva.page.goto(link);
  await expect(eva.page.getByRole('heading', { name: 'The match is on' })).toBeVisible();
  await check(eva);
  await expect(eva.page.getByRole('button', { name: /^Take this seat/ })).toHaveCount(2);
  await eva.page.getByLabel('Your name').fill('Eva');
  await eva.page.getByRole('button', { name: 'Take this seat, East' }).click();
  await expect(eva.page.getByText('You play East from the next deal.')).toBeVisible();
  await check(eva);
  await expect(eva.page.getByRole('group', { name: 'Your hand' })).toHaveCount(0);

  // Fay asks to watch. A no first, then a yes.
  await fay.page.goto(link);
  await fay.page.getByLabel('Your name').fill(fay.name);
  await fay.page.getByRole('button', { name: 'Ask to watch' }).click();
  await expect(fay.page.getByText('Waiting for Asha to let you watch…')).toBeVisible();
  const question = asha.page.getByRole('alertdialog');
  await expect(question).toContainText(`${fay.name} wants to watch`);
  await check(asha);
  await expect(ben.page.getByRole('alertdialog')).toHaveCount(0);
  await question.getByRole('button', { name: 'No' }).press('Enter');
  await expect(fay.page.getByText('The host has said no.')).toBeVisible();
  await expect(question).toBeHidden();
  await fay.page.getByRole('button', { name: 'Ask to watch' }).click();
  await question.getByRole('button', { name: /^Yes/ }).click();
  await expect(fay.page.getByRole('heading', { name: 'Whom do you watch?' })).toBeVisible();
  await check(fay);
  await fay.page.getByRole('button', { name: `${ben.name}, North` }).click();
  await expect(fay.page.getByText(`You are watching ${ben.name}.`)).toBeVisible();
  await expect(fay.page.getByRole('group', { name: 'Your hand' }).getByRole('button')).not.toHaveCount(0);
  await check(fay);
  expect(await overlaps(fay.page)).toEqual([]);
  // Everyone sees who is watching whom.
  await expect(asha.page.getByRole('listitem').filter({ hasText: `${fay.name} watching` })).toContainText(ben.name);

  // The spectator's screen follows the player's.
  turns = 0;
  await playTogether([asha, ben], () => Promise.resolve(turns++ > 4));
  const handOf = async ({ page }: Friend) => (await page.getByRole('group', { name: 'Your hand' }).innerText()).replace(/\s+/g, ' ');
  await expect.poll(async () => (await handOf(fay)) === (await handOf(ben))).toBe(true);
  await fay.page.getByLabel('Watch').selectOption({ label: 'Asha, South' });
  await expect(fay.page.getByText('You are watching Asha.')).toBeVisible();
  await expect.poll(async () => (await handOf(fay)) === (await handOf(asha))).toBe(true);

  // At the next deal, Eva plays East.
  await playTogether([asha, ben], () => eva.page.getByRole('list', { name: 'Card table' }).isVisible());
  await expect(eva.page.getByRole('group', { name: 'Your hand' }).getByRole('button')).toHaveCount(4);
  await check(eva);

  // The host sends Fay away.
  await asha.page.getByRole('button', { name: 'Rules' }).click();
  await asha.page.getByRole('button', { name: `Send ${fay.name} away` }).click();
  await asha.page.getByRole('button', { name: 'Yes, send away' }).click();
  await expect(fay.page.getByText('The host has removed you from this table.')).toBeVisible();
  await asha.page.getByRole('button', { name: 'Close' }).click();
  await expect(asha.page.getByText(`${fay.name} watching`)).toHaveCount(0);

  await playTogether([asha, ben, eva], isOver(asha));
  expect([asha, ben, eva, fay].flatMap(({ errors }) => errors)).toEqual([]);
});

test('JOIN-3: a player who loses the seat is told, and can take another', async ({ browser }) => {
  test.setTimeout(240_000);
  const [asha, ben, eva] = await Promise.all(['Asha', 'Ben', 'Eva'].map((name) => newFriend(browser, name)));
  if (!asha || !ben || !eva) throw new Error('Nobody came');
  const link = await createTable(asha);
  await join(ben, link, 'East');
  await asha.page.getByRole('button', { name: 'Start with 2 bots' }).click();
  await ben.page.getByRole('list', { name: 'Card table' }).waitFor();
  await ben.page.getByRole('button', { name: 'Rules' }).click();
  await ben.page.getByRole('button', { name: 'Leave this match' }).click();
  await ben.page.getByRole('button', { name: 'Yes, leave' }).click();
  await eva.page.goto(link);
  await eva.page.getByLabel('Your name').fill('Eva');
  await eva.page.getByRole('button', { name: 'Take this seat, East' }).click();
  await ben.page.goto(link);
  await expect(ben.page.getByText('Eva has taken your seat, East.')).toBeVisible();
  await ben.page.getByRole('button', { name: 'Take this seat, West' }).click();
  await expect(ben.page.getByText(/You play West from the next deal|Your hand/).first()).toBeVisible();
  expect([asha, ben, eva].flatMap(({ errors }) => errors)).toEqual([]);
});
