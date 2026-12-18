import { expect, test, type WebSocketRoute } from '@playwright/test';
import { choices, createTable, HOME, isOver, join, newFriend, playTogether } from './friends-support';
import { breaches, overflow, overlaps } from './support';

/** As wide and as long as names can be. */
const NAMES = ['Asha', 'Wwwwwwwwwwww', 'Mmmm Mmmmmmm', 'Dev'];

// Otherwise the report of a failed test can show a page of an earlier one.
test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close();
});

test('four friends finish a match to 3 from one shared link', async ({ browser }, { project }) => {
  test.setTimeout(300_000);
  const { viewport, isMobile, hasTouch } = project.use;
  const options = { viewport: viewport ?? null, isMobile: isMobile ?? false, hasTouch: hasTouch ?? false };
  const friends = await Promise.all(
    NAMES.map((name) => newFriend(browser, name, options)),
  );
  const [asha, ben, mary, dev] = friends;
  if (!asha || !ben || !mary || !dev) throw new Error('Nobody came');
  const link = await createTable(asha);
  await join(ben, link, 'East');
  await join(mary, link, 'North');
  await join(dev, link, 'West');
  for (const { page } of friends) {
    for (const name of NAMES) await expect(page.getByText(name).first()).toBeVisible();
    await expect(page.getByText(/^First to 3, minimum bid 16/)).toBeVisible();
  }
  await expect(ben.page.getByText('Waiting for Asha to start.')).toBeVisible();
  await expect(ben.page.getByRole('button', { name: /Start/ })).toHaveCount(0);
  await asha.page.getByRole('button', { name: 'Start match' }).click();

  const seats = mary.page.getByRole('list', { name: 'Card table' }).getByRole('listitem');
  await expect(seats.filter({ hasText: 'Mmmm Mmmmmmm, North' })).toContainText('You');
  await expect(seats.filter({ hasText: 'Asha, South' })).toContainText('Your partner');
  await expect(mary.page.getByRole('rowheader').first()).toContainText('You and Asha');

  let checks = 0;
  await playTogether(friends, async () => {
    if (checks++ % 10 === 0) {
      for (const { page } of friends) {
        expect(await overflow(page)).toEqual([0, 0]);
        expect(await overlaps(page)).toEqual([]);
      }
    }
    return isOver(asha)();
  });
  for (const { page } of friends) {
    await expect(page.getByRole('heading', { name: /win the match/ })).toBeVisible();
    // One of the sixes shows three symbols, and the others are crossed out (MATCH-5).
    const sixes = await page.locator('[data-six]').all();
    const shown = await Promise.all(
      sixes.map((six) => six.locator('[data-uncovered="true"]').count()),
    );
    expect(Math.max(...shown)).toBe(3);
    await expect(page.locator('[data-unused="true"]')).toHaveCount(12);
  }
  // The same people play another match.
  await expect(ben.page.getByText('Asha can start another match.')).toBeVisible();
  await dev.page.getByRole('button', { name: 'Leave table' }).click();
  await expect(dev.page.getByRole('button', { name: 'Play with computer' })).toBeVisible();
  await asha.page.getByRole('button', { name: 'Play again' }).click();
  await expect(ben.page.getByRole('heading', { name: /win the match/ })).toHaveCount(0);
  await expect(ben.page.getByRole('listitem').filter({ hasText: 'West, Bot' })).toBeVisible();
  expect(friends.flatMap(({ errors }) => errors)).toEqual([]);
});

test('a build without a table server does not offer online play', async ({ page }) => {
  for (const address of ['/', '/#friends', `/#table=${'0'.repeat(64)}`]) {
    await page.goto(address);
    await expect(page.getByRole('button', { name: 'Start match' })).toBeVisible();
    await expect(page.getByRole('button', { name: /friends/ })).toHaveCount(0);
  }
  await page.goto(HOME);
  await expect(page.getByRole('button', { name: 'Play with friends' })).toBeVisible();
});

test('the published game offers online play, and contacts no server before someone wants it', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  page.on('websocket', (socket) => asked.push(socket.url()));
  await page.goto('/release/');
  await page.getByRole('button', { name: 'Play with computer' }).click();
  for (let moves = 0; moves < 3; moves++) await choices(page).first().click();
  await page.goto('/release/#friends');
  await expect(page.getByRole('button', { name: 'Create table' })).toBeVisible();
  await page.getByRole('button', { name: 'What is stored?' }).click();
  await expect(page.getByRole('heading', { name: 'What is stored?' })).toBeVisible();
  const { origin } = new URL(page.url());
  expect(asked.length).toBeGreaterThan(2);
  expect(asked.filter((url) => !url.startsWith(origin) && !url.startsWith('data:'))).toEqual([]);

  // It names our server, encrypted, and no other.
  const script = asked.find((url) => url.endsWith('.js')) ?? '';
  const code = await (await page.request.get(script)).text();
  const servers = code.match(/https?:\/\/[\w.-]+(?:workers\.dev|localhost)[\w:.-]*/g) ?? [];
  expect([...new Set(servers)]).toEqual(['https://game-29-tables.game-29.workers.dev']);
  expect(code).not.toContain('localhost');
});

test('friends double and redouble, and everyone sees what the deal counts', async ({ browser }, { project }) => {
  test.setTimeout(120_000);
  const { viewport } = project.use;
  const friends = await Promise.all(NAMES.map((name) => newFriend(browser, name, { viewport })));
  const [asha, ben, mary, dev] = friends;
  if (!asha || !ben || !mary || !dev) throw new Error('Nobody came');
  const link = await createTable(asha, ['Doubling: On', '60 seconds']);
  await join(ben, link, 'East');
  await join(mary, link, 'North');
  await join(dev, link, 'West');
  await expect(dev.page.getByText(/doubling on/)).toBeVisible();
  const check = async (moment: string) => {
    for (const { page, name } of friends) {
      expect(await overflow(page), `${moment}, ${name}`).toEqual([0, 0]);
      expect(await overlaps(page), `${moment}, ${name}`).toEqual([]);
      expect(await breaches(page), `${moment}, ${name}`).toEqual([]);
    }
  };
  await asha.page.getByRole('button', { name: 'Start match' }).click();

  // Everyone passes, so the dealer bids 16 and is doubled.
  const asked = async (name: string) => {
    for (const { page } of friends) if (await page.getByRole('button', { name, exact: true }).isVisible()) return page;
    return null;
  };
  // Only these are pressed, because the helper could answer the question in the same round.
  await expect.poll(async () => {
    for (const { page } of friends) {
      const next = page.getByRole('button', { name: /^(Pass|Choose spades)$/ });
      if (await next.isVisible()) await next.click({ timeout: 1000 }).catch(() => undefined);
    }
    return (await asked('Double')) !== null;
  }, { intervals: [50], timeout: 30_000 }).toBe(true);
  await expect((await asked('Double'))?.getByText(/bid 16\. Double\? Then .* win or lose 2 points\./).first() ?? asha.page.getByText('never')).toBeVisible();
  await check('asked to double');
  await (await asked('Double'))?.getByRole('button', { name: 'Double', exact: true }).click();
  await expect.poll(async () => (await asked('Redouble')) !== null).toBe(true);
  for (const { page } of friends) {
    await expect(page.getByRole('definition').filter({ hasText: 'Counts 2' })).toBeVisible();
    await expect(page.getByRole('log', { name: 'What has happened' })).toContainText(/doubles?\. This deal counts 2 points/);
  }
  await check('asked to redouble');
  await (await asked('Redouble'))?.getByRole('button', { name: 'Redouble', exact: true }).click();
  for (const { page } of friends) await expect(page.getByRole('definition').filter({ hasText: 'Counts 4' })).toBeVisible();
  await check('redoubled');
  // A match to 3 is over with this deal, unless nobody asks for trump.
  await playTogether(friends, isOver(asha));
  await expect(asha.page.getByText(/The deal was redoubled, so they (gain|lose) 4 game points\./)).toBeVisible();
  await check('the result');
  expect(friends.flatMap(({ errors }) => errors)).toEqual([]);
});

test('a link to the old preview leads to the same table in the game', async ({ browser }) => {
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  const link = await createTable(asha);
  await join(ben, link.replace('#', 'preview/#'), 'North');
  expect(ben.page.url()).toBe(link);
  await expect(asha.page.getByText('Ben', { exact: true }).filter({ visible: true })).toBeVisible();
  // Without a table it leads to the start.
  await ben.page.goto(`${HOME}preview/`);
  await expect(ben.page.getByRole('button', { name: 'Play with friends' })).toBeVisible();
  expect(new URL(ben.page.url()).pathname).toBe(HOME);
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});

test('what is stored can be read before creating or joining, and nothing entered is lost', async ({ browser }, { project }) => {
  const { viewport } = project.use;
  const [asha, ben] = [
    await newFriend(browser, 'Asha', { viewport }), await newFriend(browser, 'Ben', { viewport }),
  ];
  const read = async ({ page }: typeof asha) => {
    await page.getByRole('button', { name: 'What is stored?' }).press('Enter');
    await expect(page.getByText(/deleted 24 hours after its last move, or after an hour/)).toBeVisible();
    await expect(page.getByText(/your last 20 tables/)).toBeVisible();
    expect(await breaches(page)).toEqual([]);
    expect(await overflow(page)).toEqual([0, 0]);
    await page.getByRole('button', { name: 'Back' }).press('Enter');
  };
  const link = await createTable(asha);
  await asha.page.goto(`${HOME}#friends`);
  await asha.page.getByLabel('Your name').fill('Someone');
  await asha.page.getByRole('radio', { name: '60 seconds' }).check();
  await read(asha);
  await expect(asha.page.getByLabel('Your name')).toHaveValue('Someone');
  await expect(asha.page.getByRole('radio', { name: '60 seconds' })).toBeChecked();

  await ben.page.goto(link);
  await ben.page.getByLabel('Your name').fill('Ben');
  await read(ben);
  await ben.page.getByRole('button', { name: 'Sit here, North' }).click();
  await expect(ben.page.getByText('Ben (you)')).toBeVisible();
});

for (const [seat, relation] of [['North', 'Your partner'], ['East', 'Opponent']] as const) {
  test(`two friends play a deal, the second as ${relation.toLowerCase()}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
    const link = await createTable(asha, ['First to 6', '17']);
    await join(ben, link, seat);
    await expect(ben.page.getByText(/^First to 6, minimum bid 17/)).toBeVisible();
    await asha.page.getByRole('button', { name: 'Start with 2 bots' }).click();
    const other = asha.page.getByRole('listitem').filter({ hasText: 'Ben' });
    await expect(other).toContainText(relation);
    await expect(asha.page.getByRole('listitem').filter({ hasText: 'Bot' })).toHaveCount(2);
    const ready = asha.page.getByRole('button', { name: 'Ready' });
    await playTogether([asha, ben], () => ready.isVisible());
    await ready.click();
    await playTogether([asha, ben], async () => !(await asha.page.getByRole('heading', { name: /^(Bid|Deal) / }).isVisible()));
    expect([...asha.errors, ...ben.errors]).toEqual([]);
  });
}

test('one person plays with three bots, with the keyboard only', async ({ browser }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard');
  test.setTimeout(120_000);
  const { page, errors } = await newFriend(browser, 'Asha');
  const focused = page.locator(':focus');
  const press = async (name: string | RegExp) => {
    const button = page.getByRole('button', { name }).and(focused);
    for (let presses = 0; (await button.count()) === 0; presses++) {
      expect(presses, `presses of Tab to reach ${String(name)}`).toBeLessThan(25);
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
  };
  await page.goto(HOME);
  await press('Play with friends');
  await expect(page.getByRole('heading', { name: 'Play with friends' })).toBeVisible();
  while ((await page.getByLabel('Your name').and(focused).count()) === 0) await page.keyboard.press('Tab');
  await page.keyboard.type('Asha');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Your table' })).toBeVisible();
  await press('Move here, West');
  await expect(page.getByText('Asha (you)')).toBeVisible();
  await press('Start with 3 bots');
  const moves = page.getByRole('group', { name: 'Your move' });
  const usable = moves.locator('button:not([aria-disabled="true"])');
  for (let actions = 0; actions < 60; actions++) {
    await usable.first().waitFor();
    if (await page.getByRole('button', { name: 'Ready' }).isVisible()) break;
    await expect(focused.and(moves).or(moves.locator(':focus'))).toHaveCount(1);
    for (let presses = 0; (await focused.and(usable).count()) === 0; presses++) {
      expect(presses).toBeLessThan(12);
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(30);
  }
  await press('Ready');
  await expect(page.getByRole('button', { name: 'Ready' })).toHaveCount(0);
  await press('Say');
  await press('Good luck!');
  await expect(page.getByText('You: Good luck!')).toBeAttached();
  expect(errors).toEqual([]);
});

test('a player who reloads is back in the same seat, at every stage', async ({ browser }) => {
  test.setTimeout(300_000);
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  const link = await createTable(asha);
  await join(ben, link, 'East');
  for (const { page, name } of [asha, ben]) {
    await page.reload();
    await expect(page.getByText(`${name} (you)`)).toBeVisible();
  }
  await expect(ben.page.getByText('Waiting for Asha to start.')).toBeVisible();
  await asha.page.getByRole('button', { name: /^Start/ }).click();

  const cards = (page: typeof asha.page) => page.getByRole('group', { name: 'Your hand' }).getByRole('img');
  const stages = {
    auction: () => asha.page.getByRole('button', { name: 'Pass' }).isVisible(),
    play: async () => (await asha.page.locator('[data-dimmed="false"]').count()) > 0 && (await cards(asha.page).count()) < 7,
    // In a short match, this result can already be the last one.
    result: async () => (await asha.page.getByRole('button', { name: 'Ready' }).isVisible()) || (await isOver(asha)()),
    end: isOver(asha),
  };
  for (const [stage, isReached] of Object.entries(stages)) {
    await playTogether([asha, ben], isReached);
    for (const { page } of [asha, ben]) {
      const hand = await cards(page).allInnerTexts();
      await page.reload();
      await expect(page.getByRole('list', { name: 'Card table' })).toBeVisible();
      if (stage === 'auction' || stage === 'play') {
        await expect.poll(() => cards(page).allInnerTexts(), stage).toEqual(hand);
      }
    }
    await expect(ben.page.getByRole('listitem').filter({ hasText: 'Ben, East' })).toContainText('You');
  }
  await expect(asha.page.getByRole('heading', { name: /win the match/ })).toBeVisible();
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});

test('a lost connection is shown to everyone, and comes back by itself', async ({ browser }) => {
  test.setTimeout(60_000);
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  let isCut = false;
  // Both halves of each connection: the page, and the server.
  const open = new Set<[WebSocketRoute, WebSocketRoute]>();
  await ben.page.routeWebSocket(/\/tables\//, (socket) => {
    if (isCut) {
      void socket.close({ code: 1001 });
      return;
    }
    open.add([socket, socket.connectToServer()]);
  });
  const cut = async () => {
    isCut = true;
    for (const [page, server] of open) {
      await server.close();
      await page.close({ code: 1001 });
    }
    open.clear();
  };
  const link = await createTable(asha);
  await join(ben, link, 'North');
  const isLost = ben.page.getByText('The connection is lost. Connecting again…');
  await cut();
  await expect(isLost).toBeVisible();
  await expect(asha.page.getByText('Ben (away)')).toBeVisible();
  isCut = false;
  await expect(isLost).toHaveCount(0);
  await expect(asha.page.getByText('Ben (away)')).toHaveCount(0);

  await asha.page.getByRole('button', { name: /^Start/ }).click();
  const seat = asha.page.getByRole('listitem').filter({ hasText: 'Ben, North' });
  // Not always a bid: if all others pass, the dealer has to take it and choose trump.
  const move = choices(ben.page).first();
  await playTogether([asha], () => move.isVisible());
  await cut();
  await expect(isLost).toBeVisible();
  await expect(seat).toContainText('Away');
  // Nothing is offered that could not be sent.
  await expect(move).toHaveCount(0);
  isCut = false;
  await expect(move).toBeVisible();
  await expect(seat).not.toContainText('Away');
  await move.click();
  await expect(asha.page.getByRole('log', { name: 'What has happened' })).toContainText('Ben ');
});

test('a second window takes over the seat', async ({ browser }) => {
  const asha = await newFriend(browser, 'Asha');
  const link = await createTable(asha);
  const second = await asha.context.newPage();
  await second.goto(link);
  await expect(second.getByText('Asha (you)')).toBeVisible();
  await expect(asha.page.getByRole('alert')).toContainText('another window');
  await asha.page.getByRole('button', { name: 'Play in this window' }).click();
  await expect(asha.page.getByText('Asha (you)')).toBeVisible();
  await expect(second.getByRole('alert')).toContainText('another window');
});

test('each problem with a table has its own explanation and a way back', async ({ browser }) => {
  test.setTimeout(60_000);
  const asha = await newFriend(browser, 'Asha');
  const late = await newFriend(browser, 'Late');
  const link = await createTable(asha);
  for (const [name, seat] of [['Ben', 'East'], ['Chitra', 'North']] as const) {
    await join(await newFriend(browser, name), link, seat);
  }
  // A name that is taken, and a seat that goes while someone is typing.
  await late.page.goto(link);
  await late.page.getByLabel('Your name').fill('asha');
  await late.page.getByRole('button', { name: 'Sit here, West' }).click();
  await expect(late.page.getByRole('alert')).toContainText('already used');
  await late.page.getByLabel('Your name').fill(' ');
  await late.page.getByRole('button', { name: 'Sit here, West' }).click();
  await expect(late.page.getByRole('alert')).toContainText('1 to 12 characters');
  await join(await newFriend(browser, 'Dev'), link, 'West');
  await expect(late.page.getByText('All four seats are taken.')).toBeVisible();
  await expect(late.page.getByRole('button', { name: /^Sit/ })).toHaveCount(0);
  // Once the match has started, all four seats are played by people, so there is only watching (WATCH-1).
  // Older pages are told that the match has started, which the server tests check.
  await asha.page.getByRole('button', { name: 'Start match' }).click();
  for (const again of [false, true]) {
    if (again) await late.page.reload();
    await expect(late.page.getByRole('heading', { name: 'The match is on' })).toBeVisible();
    await expect(late.page.getByRole('alert')).toHaveCount(0);
    await expect(late.page.getByRole('button', { name: /^Take this seat/ })).toHaveCount(0);
    await expect(late.page.getByRole('button', { name: 'Ask to watch' })).toBeVisible();
  }

  await late.page.goto(`${HOME}#table=${'0'.repeat(64)}`);
  await expect(late.page.getByRole('alert')).toContainText('no longer exists');
  await late.page.routeWebSocket(/\/tables\//, (socket) => void socket.close({ code: 4006 }));
  await late.page.reload();
  await expect(late.page.getByRole('alert')).toContainText('its limit for today');
  await late.page.getByRole('button', { name: 'Play with computer' }).click();
  await expect(late.page.getByRole('button', { name: 'Play with computer' })).toBeVisible();

  await late.page.getByRole('button', { name: 'Play with friends' }).click();
  const create = late.page.getByRole('button', { name: 'Create table' });
  await late.page.getByLabel('Your name').fill('');
  await create.click();
  await expect(late.page.getByRole('alert')).toContainText('1 to 12 characters');
  await late.page.getByLabel('Your name').fill('Late');
  for (const [status, text] of [[503, 'its limit for today'], [429, 'wait a minute']] as const) {
    await late.page.route('**/tables', (route) =>
      route.fulfill({ status, headers: { 'Access-Control-Allow-Origin': '*' } }));
    await create.click();
    await expect(late.page.getByRole('alert')).toContainText(text);
  }
});

test('playing with the computer needs no server', async ({ page }) => {
  await page.route('**/tables', (route) => route.abort());
  await page.routeWebSocket(/\/tables\//, (socket) => void socket.close({ code: 1001 }));
  await page.goto(`${HOME}#table=${'1'.repeat(64)}`);
  await expect(page.getByRole('alert')).toContainText('cannot be reached');
  await page.getByRole('button', { name: 'Play with computer' }).click();
  await page.getByRole('button', { name: 'Play with friends' }).click();
  await page.getByLabel('Your name').fill('Asha');
  await page.getByRole('button', { name: 'Create table' }).click();
  await expect(page.getByRole('alert')).toContainText('cannot be reached');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Play with computer' }).click();
  await expect(page.getByRole('list', { name: 'Card table' })).toBeVisible();

  // A match against the computer waits while its player looks at a friends' table.
  await choices(page).first().waitFor();
  const hand = await page.getByRole('group', { name: 'Your hand' }).innerText();
  await page.getByRole('button', { name: 'Rules' }).click();
  await page.getByRole('button', { name: 'Play with friends' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('group', { name: 'Your hand' })).toHaveText(hand, { useInnerText: true });
});

test('names are only ever text, whatever is in them', async ({ browser }) => {
  const asha = await newFriend(browser, '<i>A</i>');
  const link = await createTable(asha);
  const others = [['عائشة', 'East'], ['👩‍👩‍👧‍👦👩‍👩‍👧‍👦', 'North'], ['&lt;"\'`\\', 'West']] as const;
  for (const [name, seat] of others) await join(await newFriend(browser, name), link, seat);
  const { page } = asha;
  for (const [name] of others) await expect(page.getByText(name, { exact: true }).filter({ visible: true })).toBeVisible();
  expect(await page.locator('i').count()).toBe(0);
  expect(await overflow(page)).toEqual([0, 0]);
  await page.getByRole('button', { name: 'Start match' }).click();
  const seats = page.getByRole('list', { name: 'Card table' }).getByRole('listitem');
  await expect(seats.filter({ hasText: '<i>A</i>, South' })).toBeVisible();
  for (const [name] of others) await expect(seats.filter({ hasText: name })).toBeVisible();
  expect(await overflow(page)).toEqual([0, 0]);
  expect(await overlaps(page)).toEqual([]);
  expect(asha.errors).toEqual([]);
});

test('ready-made messages appear at the seat, and can be hidden', async ({ browser }) => {
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  const link = await createTable(asha);
  await join(ben, link, 'North');
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  const say = async ({ page }: typeof asha, phrase: string) => {
    await page.getByRole('button', { name: 'Say' }).click();
    await page.getByRole('button', { name: phrase }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const bubble = (friend: typeof asha, text: string) =>
    friend.page.getByRole('listitem').filter({ hasText: 'Asha, South' }).getByText(text);
  await say(asha, 'Well played!');
  await expect(bubble(ben, 'Well played!')).toBeVisible();
  await expect(bubble(asha, 'Well played!')).toBeVisible();
  await expect(ben.page.getByRole('log', { name: 'Messages' })).toHaveText('Asha: Well played!');
  // Another one has to wait.
  await asha.page.getByRole('button', { name: 'Say' }).click();
  await expect(asha.page.getByRole('button', { name: 'Sorry!' })).toHaveAttribute('aria-disabled', 'true');
  await expect(bubble(ben, 'Well played!')).toHaveCount(0, { timeout: 6000 });

  await ben.page.getByRole('button', { name: 'Say' }).click();
  await ben.page.getByLabel('Hide messages from others').check();
  await ben.page.getByRole('button', { name: 'Close' }).click();
  await expect(asha.page.getByRole('button', { name: 'Sorry!' })).toHaveAttribute('aria-disabled', 'false', { timeout: 7000 });
  await asha.page.getByRole('button', { name: 'Sorry!' }).click();
  await expect(bubble(asha, 'Sorry!')).toBeVisible();
  // Messages arrive in order, so once Ben sees his own, Asha's has arrived too.
  await say(ben, 'Thank you!');
  await expect(ben.page.getByRole('log', { name: 'Messages' })).toHaveText('You: Thank you!');
  await expect(bubble(asha, 'Sorry!')).toBeVisible();
  await expect(bubble(ben, 'Sorry!')).toHaveCount(0);
  await ben.page.reload();
  await ben.page.getByRole('button', { name: 'Say' }).click();
  await expect(ben.page.getByLabel('Hide messages from others')).toBeChecked();
});

test('the link is copied where there is no menu for sharing, or shown if that fails', async ({ browser }) => {
  const asha = await newFriend(browser, 'Asha', { permissions: ['clipboard-read', 'clipboard-write'] });
  const link = await createTable(asha);
  await asha.page.getByRole('button', { name: 'Share link' }).click();
  await expect(asha.page.getByText('Link copied.')).toBeVisible();
  expect(await asha.page.evaluate('navigator.clipboard.readText()')).toBe(link);
  await asha.page.evaluate('navigator.clipboard.writeText = () => Promise.reject(new Error())');
  await asha.page.getByRole('button', { name: 'Share link' }).click();
  await expect(asha.page.getByLabel('Copy this link')).toHaveValue(link);
  expect(await overflow(asha.page)).toEqual([0, 0]);
});

test('a bot plays for a friend who closes the page, until they come back', async ({ browser }) => {
  test.setTimeout(300_000);
  const [asha, ben] = [await newFriend(browser, 'Asha'), await newFriend(browser, 'Ben')];
  const link = await createTable(asha);
  await join(ben, link, 'East');
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  const seat = asha.page.getByRole('listitem').filter({ hasText: 'Ben, East' });
  await playTogether([asha, ben], () => choices(asha.page).first().isVisible());
  await ben.page.close();
  await expect(seat).toContainText('Away');
  // Asha has no limit now, and waits. Here the 60 seconds take 20.
  await expect(seat).toContainText('Bot is playing', { timeout: 30_000 });
  await expect(seat).not.toContainText('Away');
  // The match goes on without Ben.
  const log = asha.page.getByRole('log', { name: 'What has happened' });
  await playTogether([asha], async () => (await log.innerText()).includes('Ben plays'));

  ben.page = await ben.context.newPage();
  await ben.page.goto(link);
  await expect(ben.page.getByRole('listitem').filter({ hasText: 'Ben, East' })).toContainText('You');
  await expect(seat).not.toContainText('Bot is playing');
  await playTogether([asha, ben], isOver(asha));
  await expect(ben.page.getByRole('heading', { name: /win the match/ })).toBeVisible();
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});

test('a player who does not answer sees the time, loses the turn and can play on', async ({ browser }, { project }) => {
  test.setTimeout(120_000);
  const { viewport } = project.use;
  const [asha, ben] = [
    await newFriend(browser, 'Wwwwwwwwwwww', { viewport }), await newFriend(browser, 'Mmmmmmmmmmmm', { viewport }),
  ];
  const link = await createTable(asha);
  await join(ben, link, 'East');
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  const check = async ({ page }: typeof asha, screen: string) => {
    expect(await breaches(page), screen).toEqual([]);
    expect(await overflow(page), screen).toEqual([0, 0]);
    expect(await overlaps(page), screen).toEqual([]);
  };
  const isTimeUp = ben.page.getByText('Time is up. A bot played for you.');
  const playOn = ben.page.getByRole('button', { name: 'Play on' });
  // Ben never answers. The time is the same on both screens, and here 30 seconds take 10.
  await playTogether([asha], () => choices(ben.page).first().isVisible());
  for (const { page } of [asha, ben]) {
    await expect(page.getByRole('listitem').filter({ hasText: 'Mmmmmmmmmmmm' })).toContainText(/\d+ s left/);
  }
  await expect(ben.page.getByText('10 seconds left.')).toBeAttached();
  await expect(asha.page.getByText('10 seconds left.')).toHaveCount(0);
  await check(ben, 'the last seconds');
  await check(asha, 'the last seconds of another player');
  await expect(isTimeUp).toBeVisible({ timeout: 15_000 });
  await check(ben, 'time is up');

  // During the deal, and not only with its result.
  const hand = ben.page.getByRole('group', { name: 'Your hand' }).getByRole('button');
  const isBotPlaying = ben.page.getByRole('listitem').filter({ hasText: 'Bot is playing' });
  await playTogether([asha], async () => (await isBotPlaying.isVisible()) && (await hand.count()) > 0);
  await expect(asha.page.getByRole('listitem').filter({ hasText: 'Mmmmmmmmmmmm' })).toContainText('Bot is playing');
  await expect(choices(ben.page).filter({ hasNotText: 'Play on' })).toHaveCount(0);
  await check(ben, 'a bot is playing');
  await check(asha, 'a bot is playing for another player');
  await playOn.click();
  await expect(playOn).toHaveCount(0);
  await expect(asha.page.getByRole('listitem').filter({ hasText: 'Mmmmmmmmmmmm' })).not.toContainText('Bot is playing');
  await playTogether([asha], () => choices(ben.page).first().isVisible());
});

test('every friends screen meets WCAG AA and fits', async ({ browser }, { project }) => {
  test.setTimeout(90_000);
  const { viewport } = project.use;
  const [asha, ben] = [
    await newFriend(browser, 'Asha', { viewport }), await newFriend(browser, 'Ben', { viewport }),
  ];
  const check = async ({ page }: typeof asha, screen: string) => {
    expect(await breaches(page), screen).toEqual([]);
    expect(await overflow(page), screen).toEqual([0, 0]);
    // Outside the table, seats contain their buttons.
    if ((await page.getByRole('list', { name: 'Card table' }).count()) > 0) {
      expect(await overlaps(page), screen).toEqual([]);
    }
  };
  await asha.page.goto(HOME);
  await check(asha, 'start');
  await asha.page.getByRole('button', { name: 'Play with friends' }).click();
  await asha.page.getByRole('button', { name: 'Create table' }).click();
  await check(asha, 'create, with a problem');
  const link = await createTable(asha);
  await ben.page.goto(link);
  await ben.page.getByLabel('Your name').waitFor();
  await check(ben, 'join');
  await join(ben, link, 'East');
  await check(asha, 'waiting room of the host');
  await check(ben, 'waiting room of a guest');
  await asha.page.getByRole('button', { name: /^Start/ }).click();
  await asha.page.getByRole('button', { name: 'Say' }).click();
  await check(asha, 'messages');
  await asha.page.getByRole('button', { name: 'Good luck!' }).click();
  await ben.page.getByText('Good luck!').first().waitFor({ state: 'attached' });
  await check(ben, 'message at a seat');
  await playTogether([asha, ben], () => asha.page.getByRole('button', { name: 'Ready' }).isVisible());
  await check(asha, 'result');
  await ben.page.goto(`${HOME}#table=${'0'.repeat(64)}`);
  await ben.page.getByRole('alert').waitFor();
  await check(ben, 'no table');
});
