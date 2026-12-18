import { expect, test, type Browser, type Page } from '@playwright/test';
import { choices, createTable, isOver, join, newFriend, playTogether, type Friend } from './friends-support';
import { breaches, overflow, overlaps } from './support';

// A pretend microphone that beeps. Whether it may be used is still asked, which only
// the complete browser does, and not the smaller one for the other tests.
test.use({
  channel: 'chromium',
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--autoplay-policy=document-user-activation-required'],
  },
});

test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close();
});

const NAMES = ['Asha', 'Wwwwwwwwwwww', 'Mmmm Mmmmmmm', 'Dev'];
const SEATS = ['East', 'North', 'West'];

/** Remembers what a page does with microphones and connections. */
const WATCH = `{
  window.voice = { asked: 0, tracks: [], connections: [] };
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (wishes) => {
    voice.asked++;
    voice.wishes = wishes;
    // All friends beep alike in one browser, which would take it for an echo and remove it.
    const plain = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    const stream = await ask({ audio: plain });
    voice.tracks.push(...stream.getTracks());
    return stream;
  };
  const Real = RTCPeerConnection;
  window.RTCPeerConnection = class extends Real {
    constructor(...options) { super(...options); voice.connections.push(this); }
  };
}`;

async function open(
  browser: Browser,
  count: number,
  options = {},
  permissions = ['microphone'],
  prepare: (page: Page) => Promise<void> = () => Promise.resolve(),
) {
  const friends: Friend[] = [];
  for (const name of NAMES.slice(0, count)) {
    const friend = await newFriend(browser, name, { permissions, ...options });
    await friend.page.addInitScript(WATCH);
    await prepare(friend.page);
    friends.push(friend);
  }
  const [host, ...guests] = friends;
  if (!host) throw new Error('Nobody came');
  const link = await createTable(host, ['60 seconds']);
  for (const [index, guest] of guests.entries()) await join(guest, link, SEATS[index] ?? '');
  return { friends, host, guests, link };
}

const mic = ({ page }: Friend) => page.getByRole('button', { name: /^(Talk|Mic|Muted)/ });
/** Once someone has joined, that button mutes, and the panel opens from elsewhere. */
const openPanel = async (friend: Friend) => {
  const { page } = friend;
  if (!/^(Mic|Muted)/.test(await mic(friend).innerText())) {
    await mic(friend).click();
    return;
  }
  const say = page.getByRole('button', { name: 'Say' });
  if (await say.isVisible()) await say.click();
  await page.getByRole('button', { name: 'Who is talking' }).click();
};
const sign = ({ page }: Friend, name: string) =>
  page.getByRole('main').getByRole('listitem').filter({ hasText: name, visible: true }).getByRole('img', { name: 'Speaking' });
const closePanel = ({ page }: Friend) => page.getByRole('button', { name: 'Close' }).click();
const press = ({ page }: Friend, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
const talk = async (friend: Friend) => {
  await openPanel(friend);
  await press(friend, 'Turn on microphone');
  await expect(friend.page.getByText('Your microphone is on.')).toBeVisible();
};

/** Open connections, and how much sound each has received in the last second. */
const heard = ({ page }: Friend) =>
  page.evaluate<number[]>(`(async () => {
    const energies = () => Promise.all(
      voice.connections
        .filter(({ connectionState }) => connectionState === 'connected')
        .map(async (connection) => [...(await connection.getStats()).values()]
          .find(({ type }) => type === 'inbound-rtp')?.totalAudioEnergy ?? 0));
    const before = await energies();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const after = await energies();
    return after.map((energy, index) => energy - before[index]);
  })()`);
const hears = async (friend: Friend, count: number) => {
  await expect
    .poll(async () => (await heard(friend)).filter((energy) => energy > 1e-5).length, { timeout: 20_000 })
    .toBe(count);
};
const microphones = ({ page }: Friend) =>
  page.evaluate<string[]>(`voice.tracks.map(({ readyState }) => readyState)`);

test('four friends join one after the other, and each hears the three others', async ({ browser }, { project }) => {
  test.setTimeout(180_000);
  const { viewport } = project.use;
  const { friends, host } = await open(browser, 4, { viewport });
  // Nothing is asked for and nothing connects before someone wants it.
  for (const friend of friends) {
    expect(await friend.page.evaluate('[voice.asked, voice.connections.length]')).toEqual([0, 0]);
  }
  for (const friend of friends) await talk(friend);
  expect(await host.page.evaluate('voice.wishes')).toEqual({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  for (const friend of friends) {
    await expect(friend.page.getByRole('list', { name: 'Who is talking' }).getByText(/: microphone on$/)).toHaveCount(3);
    await hears(friend, 3);
    // Each hears the others through the page, and not only over the connection.
    expect(await friend.page.evaluate(`[...document.querySelectorAll('audio')].map(({ paused, srcObject }) => !paused && srcObject.active)`)).toEqual([true, true, true]);
    expect(await breaches(friend.page)).toEqual([]);
    expect(await overflow(friend.page)).toEqual([0, 0]);
    await closePanel(friend);
  }
  await host.page.getByRole('button', { name: 'Start match' }).click();
  await host.page.getByRole('list', { name: 'Card table' }).waitFor();
  // The conversation goes on through the match.
  let checks = 0;
  await playTogether(friends, async () => {
    if (checks++ % 10 === 0) {
      for (const { page } of friends) {
        expect(await overflow(page)).toEqual([0, 0]);
        expect(await overlaps(page)).toEqual([]);
      }
    }
    return (await host.page.getByRole('button', { name: 'Ready' }).isVisible()) || (await isOver(host)());
  });
  for (const friend of friends) await hears(friend, 3);
  expect(friends.flatMap(({ errors }) => errors)).toEqual([]);
});

test('muting sends silence, and leaving turns the microphone off', async ({ browser }) => {
  test.setTimeout(90_000);
  const { friends: [asha, ben], host } = await open(browser, 2);
  if (!asha || !ben) throw new Error('Nobody came');
  await talk(asha);
  await closePanel(asha);
  await expect(ben.page.getByRole('button', { name: 'Talk (1)' })).toBeVisible();
  await talk(ben);
  await hears(ben, 1);
  await openPanel(asha);
  await press(asha, 'Mute');
  await expect(asha.page.getByText('Your microphone is muted. You still hear the others.')).toBeVisible();
  await expect(ben.page.getByText('Asha: muted')).toBeVisible();
  await hears(ben, 0);
  await hears(asha, 1);
  await press(asha, 'Unmute');
  await hears(ben, 1);

  await press(asha, 'Leave the conversation');
  await expect(ben.page.getByText('Asha: not in the conversation')).toBeVisible();
  expect(await microphones(asha)).toEqual(['ended']);
  expect(await heard(asha)).toEqual([]);
  expect(await heard(ben)).toEqual([]);
  await expect(ben.page.locator('audio')).toHaveCount(0);
  // Leaving the table does the same.
  await closePanel(ben);
  await ben.page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect.poll(() => microphones(ben)).toEqual(['ended']);
  expect([...host.errors, ...ben.errors]).toEqual([]);
});

test('after a reload the microphone stays off until the player joins again', async ({ browser }) => {
  test.setTimeout(90_000);
  const { friends: [asha, ben] } = await open(browser, 2);
  if (!asha || !ben) throw new Error('Nobody came');
  await talk(asha);
  await talk(ben);
  await hears(ben, 1);
  await asha.page.reload();
  await expect(asha.page.getByRole('button', { name: 'Talk (1)' })).toBeVisible();
  expect(await asha.page.evaluate('voice.asked')).toBe(0);
  await expect(ben.page.getByText('Asha: not in the conversation')).toBeVisible();
  await talk(asha);
  await hears(ben, 1);
  await hears(asha, 1);
});

test('when the table is out of reach for a moment, the conversation comes back by itself', async ({ browser }) => {
  test.setTimeout(90_000);
  const { friends: [asha, ben], guests } = await open(browser, 2, {}, ['microphone'], async (page) => {
    // The last connection to the table can be cut from the page.
    await page.addInitScript(`{
      const Real = WebSocket;
      window.WebSocket = class extends Real {
        constructor(...options) { super(...options); window.cut = () => { this.onclose?.({ code: 1006 }); this.close(); }; }
      };
    }`);
  });
  if (!asha || !ben) throw new Error('Nobody came');
  await talk(asha);
  await talk(ben);
  await hears(ben, 1);
  const ids: string[] = [];
  asha.page.on('websocket', (socket) => ids.push(socket.url()));
  for (const friend of [asha, ...guests]) {
    const before = await friend.page.evaluate<number>('voice.connections.length');
    await friend.page.evaluate('cut()');
    await expect.poll(() => friend.page.evaluate<number>('voice.connections.length')).toBeGreaterThan(before);
    await hears(ben, 1);
    await hears(asha, 1);
    // It is still the same microphone, and it was not asked for again.
    expect(await friend.page.evaluate('voice.asked')).toBe(1);
    expect(await microphones(friend)).toEqual(['live']);
    await expect(friend.page.locator('audio')).toHaveCount(1);
  }
  expect(ids).toHaveLength(1);
});

test('when two networks do not allow a connection, both are told, and can try again', async ({ browser }) => {
  test.setTimeout(90_000);
  const { friends: [asha, ben] } = await open(browser, 2, {}, ['microphone'], async (page) => {
    // Allows only relays, of which there are none, and lets time run ten times faster.
    await page.addInitScript(`{
      const Real = RTCPeerConnection;
      window.isBlocked = true;
      window.RTCPeerConnection = class extends Real {
        constructor(options) { super({ ...options, ...(isBlocked && { iceTransportPolicy: 'relay' }) }); }
      };
      const wait = setTimeout;
      window.setTimeout = (run, delay = 0, ...rest) => wait(run, delay / 10, ...rest);
    }`);
  });
  if (!asha || !ben) throw new Error('Nobody came');
  await talk(asha);
  await talk(ben);
  const none = /: no connection. One of your networks may not allow it$/;
  await Promise.all(
    [asha, ben].map(({ page }) => expect(page.getByText(/: connecting…$/)).toBeVisible()),
  );
  for (const { page } of [asha, ben]) {
    await expect(page.getByText(none)).toBeVisible({ timeout: 20_000 });
    await page.evaluate('isBlocked = false');
  }
  // One of them trying again is enough.
  await press(asha, 'Try again');
  await hears(asha, 1);
  await hears(ben, 1);
  for (const { page, errors } of [asha, ben]) {
    await expect(page.getByText(none)).toHaveCount(0);
    expect(errors).toEqual([]);
  }
});

test('each problem has a sentence and another try, and the match goes on', async ({ browser }, { project }) => {
  test.setTimeout(120_000);
  const { viewport } = project.use;
  const { friends: [asha, ben], host } = await open(browser, 2, { viewport }, []);
  if (!asha || !ben) throw new Error('Nobody came');
  await host.page.getByRole('button', { name: /^Start/ }).click();
  await host.page.getByRole('list', { name: 'Card table' }).waitFor();
  const { page } = asha;
  const alert = page.getByRole('dialog').getByRole('alert');
  const retry = () => press(asha, 'Try again');

  await openPanel(asha);
  await press(asha, 'Turn on microphone');
  await expect(alert).toHaveText(/does not allow the microphone/);
  expect(await breaches(page)).toEqual([]);
  expect(await overflow(page)).toEqual([0, 0]);

  const fail = (error: string) =>
    page.evaluate(`window.realAsk ??= navigator.mediaDevices.getUserMedia;
      navigator.mediaDevices.getUserMedia = () => Promise.reject(${error})`);
  await fail(`new DOMException('', 'NotFoundError')`);
  await retry();
  await expect(alert).toHaveText('No microphone was found.');
  await fail(`new Error('odd')`);
  await retry();
  await expect(alert).toHaveText(/could not be started/);

  await asha.context.grantPermissions(['microphone']);
  await page.evaluate('navigator.mediaDevices.getUserMedia = window.realAsk');
  await retry();
  await expect(page.getByText('Your microphone is on.')).toBeVisible();
  await expect(alert).toHaveCount(0);

  // The device takes the microphone away and gives it back, as for a call.
  await page.evaluate(`voice.tracks.at(-1).dispatchEvent(new Event('mute'))`);
  await expect(alert).toHaveText(/has stopped the microphone/);
  await page.evaluate(`voice.tracks.at(-1).dispatchEvent(new Event('unmute'))`);
  await expect(alert).toHaveCount(0);
  // It takes it away for good.
  await page.evaluate(`voice.tracks.at(-1).dispatchEvent(new Event('ended'))`);
  await expect(alert).toHaveText(/has stopped the microphone/);
  await closePanel(asha);
  await expect(mic(asha)).toHaveText(/^Mic stopped/);
  expect(await overlaps(page)).toEqual([]);
  expect(await overflow(page)).toEqual([0, 0]);

  // Connections that cannot even be made do not stop anybody from playing.
  await page.evaluate(`window.RTCPeerConnection = class { constructor() { throw new Error('broken'); } }`);
  await ben.context.grantPermissions(['microphone']);
  await talk(ben);
  await closePanel(ben);
  // One press on the table is enough.
  await mic(asha).click();
  await expect(mic(asha)).toHaveText(/^Mic on/);
  await playTogether([asha, ben], () => page.getByRole('button', { name: 'Ready' }).isVisible());
  expect(await choices(page).count()).toBe(0);
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});

test('one press mutes, in the waiting room and at the table, and the sign shows who is speaking', async ({ browser }, { project }) => {
  test.setTimeout(120_000);
  const { viewport } = project.use;
  const { friends, host } = await open(browser, 3, { viewport });
  const [asha, ben, mary] = friends;
  if (!asha || !ben || !mary) throw new Error('Nobody came');
  for (const friend of friends) {
    await talk(friend);
    await closePanel(friend);
  }
  const everyoneSees = async (speaking: readonly Friend[]) => {
    for (const viewer of friends) {
      for (const friend of friends) {
        if (speaking.includes(friend)) await expect(sign(viewer, friend.name)).toBeVisible();
        else await expect(sign(viewer, friend.name)).toHaveCount(0);
      }
    }
  };
  const mute = async (friend: Friend) => {
    await mic(friend).click();
    await expect(mic(friend)).toHaveText(/^Muted/);
    await expect(friend.page.getByRole('dialog')).toHaveCount(0);
  };
  await everyoneSees(friends);
  for (const { page } of friends) expect(await overflow(page)).toEqual([0, 0]);
  await mute(ben);
  await everyoneSees([asha, mary]);
  await hears(asha, 1);
  await mic(ben).click();
  await hears(asha, 2);

  await host.page.getByRole('button', { name: /^Start/ }).click();
  for (const { page } of friends) await page.getByRole('list', { name: 'Card table' }).waitFor();
  // Each alone, seen from every seat.
  for (const friend of friends) await mute(friend);
  await everyoneSees([]);
  for (const friend of friends) {
    await mic(friend).click();
    await everyoneSees([friend]);
    for (const { page } of friends) {
      expect(await overflow(page)).toEqual([0, 0]);
      expect(await overlaps(page)).toEqual([]);
    }
    expect(await breaches(friend.page)).toEqual([]);
    await mute(friend);
  }
  // Someone who says nothing has no sign, although the microphone is on.
  await asha.page.evaluate('voice.tracks.at(-1).stop()');
  await mic(asha).click();
  await mic(ben).click();
  await everyoneSees([ben]);
  for (const { errors } of friends) expect(errors).toEqual([]);
});

test('silencing concerns one person on one device, and lasts when they come back', async ({ browser }) => {
  test.setTimeout(90_000);
  const sent: string[] = [];
  const { friends } = await open(browser, 3, {}, ['microphone'], (page) => {
    page.on('websocket', (socket) => {
      socket.on('framesent', ({ payload }) => sent.push(String(payload)));
    });
    return Promise.resolve();
  });
  const [asha, ben, mary] = friends;
  if (!asha || !ben || !mary) throw new Error('Nobody came');
  for (const friend of friends) await talk(friend);
  for (const friend of friends) await hears(friend, 2);
  const played = ({ page }: Friend) =>
    page.evaluate<number>(`[...document.querySelectorAll('audio')].filter(({ muted }) => !muted).length`);
  const { length } = sent;
  await press(asha, `Silence ${ben.name}`);
  expect(await played(asha)).toBe(1);
  await expect(asha.page.getByText(`${ben.name}: microphone on, silenced by you`)).toBeVisible();
  expect(sent.slice(length).filter((text) => text !== 'ping')).toEqual([]);
  expect([await played(ben), await played(mary)]).toEqual([2, 2]);
  // It is Ben who cannot be heard, and not Mary.
  await press(mary, 'Leave the conversation');
  await expect(asha.page.getByText(`${mary.name}: not in the conversation`)).toBeVisible();
  expect(await played(asha)).toBe(0);

  await press(ben, 'Leave the conversation');
  await expect(asha.page.getByText(`${ben.name}: not in the conversation, silenced by you`)).toBeVisible();
  await press(ben, 'Turn on microphone');
  // Ben is connected again, and still silent.
  await expect.poll(() => heard(asha)).toEqual([0]);
  expect(await played(asha)).toBe(0);
  await press(asha, `Hear again ${ben.name}`);
  expect(await played(asha)).toBe(1);
  await hears(asha, 1);
});

test('joining and leaving is shown and announced once', async ({ browser }) => {
  test.setTimeout(90_000);
  const { friends: [asha, ben], host } = await open(browser, 2);
  if (!asha || !ben) throw new Error('Nobody came');
  await talk(asha);
  await expect(ben.page.getByRole('status').filter({ hasText: 'Asha has joined the conversation.' })).toBeVisible();
  await closePanel(asha);
  await host.page.getByRole('button', { name: /^Start/ }).click();
  await ben.page.getByRole('list', { name: 'Card table' }).waitFor();
  const messages = ben.page.getByRole('log', { name: 'Messages' });
  const seat = ben.page.getByRole('listitem').filter({ hasText: 'Asha, South' });
  await expect(messages).toHaveCount(0, { timeout: 6000 });
  await openPanel(asha);
  await press(asha, 'Leave the conversation');
  await expect(seat.getByText('Left the talk')).toBeVisible();
  await expect(messages).toHaveText('Asha has left the conversation.');
  // Nobody is told about themselves.
  await expect(asha.page.getByRole('log', { name: 'Messages' })).toHaveCount(0);
  await press(asha, 'Turn on microphone');
  await expect(seat.getByText('Joined the talk')).toBeVisible();
  await expect(messages).toHaveText('Asha has joined the conversation.');
  // Someone who comes back is not told what has long been so.
  await ben.page.reload();
  await ben.page.getByRole('button', { name: 'Talk (1)' }).waitFor();
  await expect(messages).toHaveCount(0);
});

test('when voice is switched off, the conversation ends with a sentence and the match goes on', async ({ browser }, { project }) => {
  test.setTimeout(90_000);
  const { viewport } = project.use;
  const { friends: [asha, ben], host } = await open(browser, 2, { viewport }, ['microphone'], async (page) => {
    await page.addInitScript(`{
      const Real = WebSocket;
      window.WebSocket = class extends Real {
        set onmessage(hear) {
          super.onmessage = hear && ((event) => {
            if (!window.isOff || event.data === 'pong') return hear(event);
            const message = JSON.parse(event.data);
            if (message.room) delete message.room.talkers;
            hear({ data: JSON.stringify(message) });
          });
        }
      };
    }`);
  });
  if (!asha || !ben) throw new Error('Nobody came');
  for (const friend of [asha, ben]) await talk(friend);
  await closePanel(asha);
  await host.page.getByRole('button', { name: /^Start/ }).click();
  await asha.page.getByRole('list', { name: 'Card table' }).waitFor();
  await asha.page.evaluate('isOff = true');
  await openPanel(ben);
  await press(ben, 'Leave the conversation');
  await expect(mic(asha)).toHaveText('Talk is off');
  await expect(asha.page.getByRole('alert')).toHaveText('Talking is switched off at the moment. You can play on.');
  expect(await microphones(asha)).toEqual(['ended']);
  await mic(asha).click();
  await expect(asha.page.getByRole('button', { name: /microphone|Try again/ })).toHaveCount(0);
  expect(await breaches(asha.page)).toEqual([]);
  await closePanel(asha);
  await closePanel(ben);
  expect(await overflow(asha.page)).toEqual([0, 0]);
  expect(await overlaps(asha.page)).toEqual([]);
  await playTogether([asha, ben], () => asha.page.getByRole('button', { name: 'Ready' }).isVisible());
  expect([...asha.errors, ...ben.errors]).toEqual([]);
});

test('the published game can talk, and a match against the computer has none of it', async ({ page }) => {
  await page.addInitScript(WATCH);
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.js')) scripts.push(request.url());
  });
  await page.goto('/release/');
  const code = await (await page.request.get(scripts[0] ?? '')).text();
  expect(code).toContain('RTCPeerConnection');
  await page.getByRole('button', { name: 'Play with computer' }).click();
  for (let moves = 0; moves < 3; moves++) await choices(page).first().click();
  await expect(page.getByRole('button', { name: /^(Talk|Mic)/ })).toHaveCount(0);
  expect(await page.evaluate('[voice.asked, voice.connections.length]')).toEqual([0, 0]);
});

test('WATCH-4: a spectator talks with the players, and leaves the conversation when sent away', async ({ browser }) => {
  test.setTimeout(180_000);
  const { host, guests, link } = await open(browser, 2);
  const [ben] = guests;
  if (!ben) throw new Error('Nobody came');
  await host.page.getByRole('button', { name: /^Start/ }).click();
  await host.page.getByRole('list', { name: 'Card table' }).waitFor();
  const fay = await newFriend(browser, 'Fay', { permissions: ['microphone'] });
  await fay.page.addInitScript(WATCH);
  await fay.page.goto(link);
  await fay.page.getByLabel('Your name').fill('Fay');
  await fay.page.getByRole('button', { name: 'Ask to watch' }).click();
  await host.page.getByRole('alertdialog').getByRole('button', { name: /^Yes/ }).click();
  await fay.page.getByRole('button', { name: 'Asha, South' }).click();
  await expect(fay.page.getByText('You are watching Asha.')).toBeVisible();
  for (const friend of [host, ben, fay]) {
    await talk(friend);
    await closePanel(friend);
  }
  for (const friend of [host, ben, fay]) await hears(friend, 2);
  await openPanel(host);
  await expect(host.page.getByRole('list', { name: 'Who is talking' }).getByText('Fay (watching): microphone on')).toBeVisible();
  await closePanel(host);
  await host.page.getByRole('button', { name: 'Rules' }).click();
  await host.page.getByRole('button', { name: 'Send Fay away' }).click();
  await host.page.getByRole('button', { name: 'Yes, send away' }).click();
  await expect(fay.page.getByText('The host has removed you from this table.')).toBeVisible();
  await host.page.getByRole('button', { name: 'Close' }).click();
  await hears(host, 1);
  expect(await microphones(fay)).toEqual(['ended']);
  expect([host, ben, fay].flatMap(({ errors }) => errors)).toEqual([]);
});
