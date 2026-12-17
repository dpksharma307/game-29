import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { strategicBot } from '../../src/bots/strategic';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import { BOT_PAUSE, LiveMatch, PAIR_WAIT, REVEAL_PAUSE, TRICK_PAUSE } from '../../src/match/live';
import { CLOSE } from '../../src/match/protocol';
import { recordFromText, recordToText, type MatchRecord } from '../../src/match/record';
import { MatchRunner } from '../../src/match/runner';
import { Room, SILENT_TIME } from '../../src/server/room';
import { pick } from '../support/random-play';
import { openRoom, playToEnd, seatFour, SETTINGS, Visitor } from '../support/room';
import { seededSource } from '../support/seeded';
import { findTwins } from '../support/twins';

// Written out, because these are the rules.
const TURN = 30_000;
const GONE_TIME = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

type Players = readonly Visitor[];
const stageOf = (player: Visitor) => player.last('state').snapshot.view.deal?.stage;
const actionsOf = (player: Visitor) => player.last('state').snapshot.actions;
const actorOf = (players: Players) => players.find((player) => actionsOf(player).length > 0);
const stepsOf = ({ stored }: { stored: { record?: MatchRecord } }) => stored.record?.steps ?? [];

/** The one who must act now. */
function actor(players: Players): Visitor {
  const found = actorOf(players);
  if (!found) throw new Error('Nobody can act');
  return found;
}

/** Plays with the first legal action each time, until the condition holds while someone can act. */
function playUntil(players: Players, isReached: (player: Visitor) => boolean) {
  for (let steps = 0; steps < 5000; steps++) {
    const player = actorOf(players);
    if (player && isReached(player)) return player;
    const [action] = player ? actionsOf(player) : [];
    if (player && action) player.say({ type: 'act', action });
    else if (stageOf(players[0] as Visitor)?.name === 'finished') {
      for (const other of players) other.say({ type: 'ready' });
      vi.advanceTimersByTime(100);
    } else vi.advanceTimersByTime(100);
  }
  throw new Error('It never happened');
}

function playUntilResult(players: Players) {
  const [first] = players;
  for (let steps = 0; first && steps < 5000; steps++) {
    if (stageOf(first)?.name === 'finished' && !first.last('state').snapshot.trickWinner) return;
    const player = actorOf(players);
    const [action] = player ? actionsOf(player) : [];
    if (player && action) player.say({ type: 'act', action });
    else vi.advanceTimersByTime(100);
  }
  throw new Error('The deal does not end');
}

function startFour(seed?: number, changes?: Partial<Settings>) {
  const open = seatFour(seed, changes);
  open.asha.say({ type: 'start' });
  vi.advanceTimersByTime(0);
  return open;
}

const isPlaying = (player: Visitor) => stageOf(player)?.name === 'playing';

test('TIME-1, TIME-2: each kind of turn ends after 30 seconds, not before', () => {
  for (const kind of ['bid', 'choose-trump', 'play']) {
    const open = startFour();
    const player = playUntil(open.all, (one) => actionsOf(one).some(({ type }) => type === kind));
    const { seat } = player.last('clock');
    expect(seat).toBe(player.view.you);
    const steps = [...stepsOf(open)];
    vi.advanceTimersByTime(player.last('clock').left - 1);
    expect(stepsOf(open)).toHaveLength(steps.length);
    expect(player.count('time-up')).toBe(0);
    vi.advanceTimersByTime(1);
    const step = stepsOf(open)[steps.length];
    expect(step).toMatchObject({ seat });
    // In the auction nobody is committed to a bid they did not choose.
    if (kind === 'bid') expect(step).toEqual({ seat, action: { type: 'pass' } });
    expect(player.count('time-up')).toBe(1);
    expect(open.all.filter((other) => other.count('time-up') > 0)).toEqual([player]);
    vi.clearAllTimers();
  }
});

test('TIME-2: whoever does not answer about a double has said no, also with every reason to raise', () => {
  const asked = { double: 0, redouble: 0 };
  let reasons = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const open = startFour(seed, { doubling: true });
    playUntil(open.all, (one) => actionsOf(one).some(({ type }) => type === 'double'));
    // Every second table has a double, so that the bidding team is asked too.
    if (seed % 2) actor(open.all).say({ type: 'act', action: { type: 'double' } });
    while (stageOf(open.asha)?.name === 'doubling') {
      const player = actor(open.all);
      const { view, actions } = player.last('state').snapshot;
      const question = actions[0]?.type;
      if (question === 'double' || question === 'redouble') asked[question]++;
      if (strategicBot(view, actions).type === question) reasons++;
      expect(player.last('clock')).toEqual({ type: 'clock', seat: player.view.you, left: TURN });
      const { length } = stepsOf(open);
      vi.advanceTimersByTime(TURN - 1);
      expect(stepsOf(open)).toHaveLength(length);
      vi.advanceTimersByTime(1);
      expect(stepsOf(open)[length]).toEqual({ seat: player.view.you, action: { type: 'decline-double' } });
      expect(player.count('time-up')).toBe(1);
    }
    expect(stageOf(open.asha)).toMatchObject({ name: 'playing', stakes: seed % 2 ? 2 : 1 });
    vi.clearAllTimers();
  }
  expect(asked).toEqual({ double: 150, redouble: 150 });
  // A bot in their place would have raised.
  expect(reasons).toBeGreaterThan(0);
});

test('TIME-3: a bot that has taken over does answer about a double', () => {
  // A defender with two Js, whose player has left.
  for (let seed = 1; seed <= 400; seed++) {
    const open = startFour(seed, { doubling: true });
    const defender = playUntil(open.all, (one) => actionsOf(one).some(({ type }) => type === 'double'));
    const { hand } = defender.last('state').snapshot;
    if (hand.filter((card) => card.startsWith('J')).length < 2) {
      vi.clearAllTimers();
      continue;
    }
    defender.say({ type: 'leave' });
    const { length } = stepsOf(open);
    vi.advanceTimersByTime(BOT_PAUSE);
    expect(stepsOf(open)[length]).toEqual({ seat: defender.view.you, action: { type: 'double' } });
    return;
  }
  throw new Error('No such deal');
});

test('TIME-1: the time starts only when the player can act, and anew for each action', () => {
  const { all } = startFour();
  // The end of a trick: while it is shown, nobody has a clock.
  const last = playUntil(all, (player) => {
    const stage = stageOf(player);
    return stage?.name === 'playing' && stage.trick.length === 3;
  });
  const [card] = actionsOf(last);
  if (card) last.say({ type: 'act', action: card });
  expect(all.map((player) => player.last('clock').seat)).toEqual([null, null, null, null]);
  vi.advanceTimersByTime(PAIR_WAIT);
  const leader = actor(all);
  expect(leader.last('clock').seat).toBe(leader.view.you);

  // Asking for trump is an action of its own. The card after it gets the full time.
  const asker = playUntil(all, (player) => actionsOf(player).some(({ type }) => type === 'ask-for-trump'));
  vi.advanceTimersByTime(20_000);
  asker.say({ type: 'act', action: { type: 'ask-for-trump' } });
  expect(asker.last('clock').seat).toBeNull();
  vi.advanceTimersByTime(REVEAL_PAUSE);
  expect(asker.last('clock')).toEqual({ type: 'clock', seat: asker.view.you, left: TURN });
});

test('SET-6: the host can give 60 seconds for each turn', () => {
  const stored: { record?: MatchRecord } = {};
  const room = new Room({
    settings: { ...SETTINGS, turnTime: 60 },
    members: [],
    saveMembers: () => undefined,
    beginMatch: () => undefined,
    endMatch: () => undefined,
    saveRefused: () => undefined,
    saveSettings: () => undefined,
    saveMatch: (record) => {
      stored.record = record;
    },
    random: seededSource(3),
  });
  const all = (['south', 'east'] as const).map((seat, index) => {
    const player = new Visitor(room, `hash-${seat}`);
    room.connect(player.hash, player);
    player.sit(`Friend ${String(index)}`, seat);
    return player;
  });
  all[0]?.say({ type: 'start' });
  const player = playUntil(all, () => true);
  expect(player.last('clock').left).toBe(60_000);
  const { length } = stepsOf({ stored });
  vi.advanceTimersByTime(59_999);
  expect(stepsOf({ stored })).toHaveLength(length);
  vi.advanceTimersByTime(1);
  expect(stepsOf({ stored }).length).toBeGreaterThan(length);
});

test('TIME-2: a bot that asks for trump in someone’s place also plays the card', () => {
  let found = 0;
  for (let seed = 1; found < 3 && seed < 200; seed++) {
    const open = startFour(seed);
    const { all } = open;
    for (let turns = 0; turns < 40 && stageOf(open.asha)?.name !== 'finished'; turns++) {
      const player = actorOf(all);
      if (!player) {
        vi.advanceTimersByTime(100);
        continue;
      }
      if (!actionsOf(player).some(({ type }) => type === 'ask-for-trump')) {
        const [action] = actionsOf(player);
        if (action) player.say({ type: 'act', action });
        continue;
      }
      const before = stepsOf(open).length;
      vi.advanceTimersByTime(TURN);
      const step = stepsOf(open)[before];
      if (!step || 'deck' in step || step.action.type !== 'ask-for-trump') break;
      found++;
      const seat = player.view.you;
      // The player cannot step in between.
      vi.advanceTimersByTime(REVEAL_PAUSE);
      expect(actionsOf(player)).toEqual([]);
      vi.advanceTimersByTime(BOT_PAUSE);
      expect(stepsOf(open)[before + 1]).toMatchObject({ seat, action: { type: 'play' } });
      // It was one missed turn, so the seat is still theirs.
      expect(player.count('time-up')).toBe(1);
      expect(player.view.members.some(({ bot }) => bot)).toBe(false);
      break;
    }
    vi.clearAllTimers();
  }
  expect(found).toBe(3);
});

test('TIME-3: after two missed turns in a row a bot takes over, until the player says otherwise (TIME-4)', () => {
  const open = startFour();
  const { all, ben } = open;
  const bensTurn = () => playUntil(all, (player) => player === ben && isPlaying(player));
  const isBot = () => ben.view.members.find(({ name }) => name === 'Ben')?.bot;
  bensTurn();
  vi.advanceTimersByTime(TURN);
  expect(isBot()).toBe(false);
  // Playing once in between starts the count anew.
  bensTurn();
  const [first] = actionsOf(ben);
  if (first) ben.say({ type: 'act', action: first });
  bensTurn();
  vi.advanceTimersByTime(TURN);
  expect(isBot()).toBe(false);
  bensTurn();
  vi.advanceTimersByTime(TURN);
  expect(isBot()).toBe(true);
  expect(ben.isIdle).toBe(true);

  // From now on the bot plays without waiting, and Ben can only watch.
  const others = all.filter((player) => player !== ben);
  const { length } = stepsOf(open);
  playUntil(others, () => stepsOf(open).slice(length).some((step) => !('deck' in step) && step.seat === 'east'));
  expect(actionsOf(ben)).toEqual([]);
  ben.say({ type: 'ready' });
  expect(isBot()).toBe(true);
  ben.say({ type: 'resume' });
  expect(isBot()).toBe(false);
  expect(ben.isIdle).toBe(false);
  bensTurn();
  expect(actionsOf(ben).length).toBeGreaterThan(0);
});

test('TIME-3: a lost seat is held for 60 seconds, for each player by themselves', () => {
  const { room, asha, ben, chitra, dev } = startFour();
  const bots = () => asha.view.members.filter(({ bot }) => bot).map(({ name }) => name);
  room.disconnect('hash-b', ben);
  vi.advanceTimersByTime(10_000);
  room.disconnect('hash-c', chitra);
  expect(asha.view.members.filter(({ away }) => away).map(({ name }) => name)).toEqual(['Ben', 'Chitra']);
  // Those who are there play, so that only the absence counts.
  const wait = (time: number) => {
    for (let passed = 0; passed < time; passed += 100) {
      for (const player of [asha, dev]) {
        const [action] = actionsOf(player);
        if (action) player.say({ type: 'act', action });
      }
      vi.advanceTimersByTime(100);
    }
  };
  wait(GONE_TIME - 10_000 - 100);
  expect(bots()).toEqual([]);
  wait(100);
  expect(bots()).toEqual(['Ben']);
  wait(9_900);
  expect(bots()).toEqual(['Ben']);
  wait(100);
  expect(bots()).toEqual(['Ben', 'Chitra']);
});

test('TIME-3: whoever leaves is replaced at once, keeps the seat, and is not the host meanwhile', () => {
  const open = startFour();
  const { visit, asha, ben } = open;
  const { members } = open.stored;
  asha.say({ type: 'leave' });
  open.room.disconnect('hash-a', asha);
  expect(ben.view.members[0]).toEqual({ seat: 'south', name: 'Asha', away: true, bot: true });
  expect(ben.view.host).toBe('east');
  expect(open.stored.members).toEqual(members);
  const back = visit('hash-a');
  expect(back.view).toMatchObject({ you: 'south', host: 'south' });
  expect(ben.view.members[0]).toMatchObject({ away: false, bot: false });
});

test('TIME-4: a player comes back at any moment, and the bot does nothing more', () => {
  const reached = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const open = startFour(seed);
    const { room, visit, ben, all } = open;
    const others = all.filter((player) => player !== ben);
    ben.say({ type: 'leave' });
    room.disconnect('hash-b', ben);
    // Some pauses of the bot are cut short, others are just over.
    const random = seededSource(seed);
    for (let moment = 0; moment < 40; moment++) {
      const time = random() % 900;
      vi.advanceTimersByTime(time);
      const back = visit('hash-b');
      const { view, trickWinner, reveal } = back.last('state').snapshot;
      const stage = view.deal?.stage;
      reached.add(`${stage?.name ?? ''}${trickWinner ? ' trick' : ''}${reveal ? ' reveal' : ''}`);
      const isTurn = (stage?.name === 'auction' || stage?.name === 'playing') && stage.turn === 'east' && !trickWinner && !reveal;
      if (isTurn) {
        reached.add('own turn');
        const { length } = stepsOf(open);
        expect(actionsOf(back).length).toBeGreaterThan(0);
        expect(back.last('clock')).toEqual({ type: 'clock', seat: 'east', left: TURN });
        vi.advanceTimersByTime(BOT_PAUSE * 3);
        expect(stepsOf(open)).toHaveLength(length);
      }
      back.say({ type: 'leave' });
      room.disconnect('hash-b', back);
      const player = actorOf(others);
      const [action] = player ? actionsOf(player) : [];
      if (player && action) player.say({ type: 'act', action });
    }
    vi.clearAllTimers();
  }
  expect([...reached]).toEqual(expect.arrayContaining(['auction', 'playing', 'playing trick', 'own turn']));
});

test('TIME-5: who plays alone with bots has no limit, and the table can sleep', () => {
  const { visit, stored } = openRoom();
  const asha = visit('hash-a');
  asha.sit('Asha', 'south');
  asha.say({ type: 'start' });
  playUntil([asha], () => true);
  expect(asha.count('clock')).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  const { length } = stepsOf({ stored });
  vi.advanceTimersByTime(3_600_000);
  expect(stepsOf({ stored })).toHaveLength(length);
});

test('TIME-5: the limit ends when nobody else is waiting, and returns with them', () => {
  const { room, visit, stored } = openRoom();
  const [asha, ben] = [visit('hash-a'), visit('hash-b')];
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'east');
  asha.say({ type: 'start' });
  playUntil([asha, ben], (player) => player === asha);
  expect(asha.last('clock').seat).toBe('south');
  room.disconnect('hash-b', ben);
  expect(asha.last('clock').seat).toBeNull();
  const { length } = stepsOf({ stored });
  vi.advanceTimersByTime(3_600_000);
  expect(stepsOf({ stored })).toHaveLength(length);
  expect(asha.view.members[1]).toMatchObject({ bot: true });
  // Nothing is left to wait for, so it sleeps. It wakes up knowing who plays.
  expect(vi.getTimerCount()).toBe(0);
  const woken = openRoom(stored, true);
  const sleeper = new Visitor(woken.room, 'hash-a');
  woken.room.wakeUp(new Map([['hash-a', sleeper]]));
  expect(sleeper.received).toEqual([]);
  const back = woken.visit('hash-b');
  expect(sleeper.view.members[1]).toMatchObject({ away: false, bot: false });
  expect(sleeper.last('clock')).toEqual({ type: 'clock', seat: 'south', left: TURN });
  expect(back.last('clock')).toEqual(sleeper.last('clock'));
});

test('TIME-5: a match where nobody is playing stands still, also with someone who only watches', () => {
  const open = openRoom();
  const [asha, ben] = [open.visit('hash-a'), open.visit('hash-b')];
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'east');
  asha.say({ type: 'start' });
  // Asha stops answering, and a bot takes over.
  for (let turns = 0; !asha.isIdle; turns++) {
    if (turns > 2000) throw new Error('Asha is never replaced');
    const [action] = actionsOf(ben);
    if (action) ben.say({ type: 'act', action });
    ben.say({ type: 'ready' });
    vi.advanceTimersByTime(1000);
  }
  open.room.disconnect('hash-b', ben);
  const { length } = stepsOf(open);
  // The server looks once more for silent players, and then nothing keeps it awake.
  vi.advanceTimersByTime(5000);
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(3_600_000);
  expect(stepsOf(open)).toHaveLength(length);

  // After sleep, the server still knows that Asha only watches.
  const woken = openRoom(open.stored, true);
  const sleeper = new Visitor(woken.room, 'hash-a');
  sleeper.isIdle = true;
  woken.room.wakeUp(new Map([['hash-a', sleeper]]));
  vi.advanceTimersByTime(60_000);
  expect(stepsOf(open)).toHaveLength(length);
  expect(sleeper.received).toEqual([]);
  sleeper.say({ type: 'resume' });
  vi.advanceTimersByTime(60_000);
  expect(sleeper.view.members[0]).toMatchObject({ bot: false });
  expect(stepsOf(open).length + actionsOf(sleeper).length).toBeGreaterThan(length);
});

test('TIME-3: a phone that goes silent counts as gone since it was last heard from', () => {
  const { room, visit, asha, ben, chitra, dev, all } = startFour();
  // Everyone else goes on playing.
  const others = [asha, chitra, dev];
  ben.silentSince = Date.now();
  const begin = Date.now();
  let [awayAfter, botAfter] = [0, 0];
  while (botAfter === 0) {
    if (Date.now() - begin > 300_000) throw new Error('Nobody notices');
    const player = actorOf(others);
    // Slowly, so that a clock is nearly always running.
    if (player && Date.now() % 4000 === 0) {
      const [action] = actionsOf(player);
      if (action) player.say({ type: 'act', action });
    }
    for (const other of others) other.say({ type: 'ready' });
    vi.advanceTimersByTime(200);
    const member = asha.view.members.find(({ name }) => name === 'Ben');
    if (member?.away) awayAfter ||= Date.now() - begin;
    if (member?.bot) botAfter = Date.now() - begin;
  }
  expect(ben.closed).toBe(CLOSE.silent);
  expect(awayAfter).toBeGreaterThanOrEqual(SILENT_TIME);
  expect(awayAfter).toBeLessThan(SILENT_TIME + 15_000);
  expect(Math.round(botAfter / 1000)).toBeLessThanOrEqual(62);
  expect(all.filter(({ closed }) => closed !== null)).toEqual([ben]);
  expect(visit('hash-b').view.you).toBe('east');
  // The end of the old connection, noticed at last, changes nothing.
  room.disconnect('hash-b', ben);
  expect(asha.view.members.find(({ name }) => name === 'Ben')).toMatchObject({ away: false, bot: false });
});

test('TIME-2: of a move and the end of the time, exactly one counts', () => {
  for (const early of [1, 0, -1]) {
    const open = startFour();
    const player = playUntil(open.all, isPlaying);
    const { length } = stepsOf(open);
    const [action] = actionsOf(player);
    vi.advanceTimersByTime(TURN - early);
    if (action) player.say({ type: 'act', action });
    const own = stepsOf(open).slice(length).filter((step) => !('deck' in step) && step.seat === player.view.you);
    expect(own).toHaveLength(1);
    expect(player.count('time-up')).toBe(early > 0 ? 0 : 1);
    vi.clearAllTimers();
  }
});

test('PAIR-7, PAIR-9, TIME-5: a holder who is away or slow is not betrayed, and nobody has a clock', () => {
  for (const { withPair, without, holder, leader, others } of findTwins(15)) {
    for (const isAway of [true, false]) {
      const seen = [withPair, without].map((record) => {
        const stored = {
          members: SEATS.map((seat) => ({ seat, name: `Friend ${seat[0] ?? ''}`, keyHash: `hash-${seat}` })),
          record,
        };
        const { visit } = openRoom(stored);
        const start = Date.now();
        const players = new Map<Seat, Visitor>();
        for (const seat of SEATS) if (!(isAway && seat === holder)) players.set(seat, visit(`hash-${seat}`));
        const log: unknown[] = [];
        for (const seat of others) {
          const player = players.get(seat);
          if (!player) continue;
          const { send } = player;
          player.send = (text) => {
            log.push([seat, Date.now() - start, text]);
            send(text);
          };
        }
        vi.advanceTimersByTime(TRICK_PAUSE);
        expect(players.get(others[0] as Seat)?.count('clock')).toBe(0);
        vi.advanceTimersByTime(PAIR_WAIT - TRICK_PAUSE + (leader === holder ? 0 : 1000));
        vi.clearAllTimers();
        return log;
      });
      expect(seen[0]?.length).toBeGreaterThan(0);
      expect(seen[0]).toEqual(seen[1]);
    }
  }
});

test('TIME-2, TIME-3, TIME-4: matches where people come, go and are slow always end legally', () => {
  const happened = { timeUps: 0, handOvers: 0, returns: 0, matches: 0 };
  for (let seed = 1; seed <= 60; seed++) {
    const random = seededSource(seed);
    const open = seatFour(seed, { doubling: seed % 2 === 0 });
    const { room, visit } = open;
    let players = [...open.all];
    const hashes = players.map(({ hash }) => hash);
    open.asha.say({ type: 'start' });
    vi.advanceTimersByTime(1);
    for (let steps = 0; ; steps++) {
      if (steps > 100_000) throw new Error(`Match ${String(seed)} does not end`);
      const score = open.stored.record?.gamePoints;
      if (score && Math.max(...Object.values(score).map(Math.abs)) === 3) break;
      const chance = random() % 200;
      if (chance === 0 && players.length > 0) {
        const player = pick(players, random);
        if (random() % 2 === 0) player.say({ type: 'leave' });
        room.disconnect(player.hash, player);
        players = players.filter((other) => other !== player);
      } else if (chance < 4) {
        const hash = pick(hashes, random);
        if (!players.some((player) => player.hash === hash)) {
          players.push(visit(hash));
          happened.returns++;
        }
      } else if (chance < 6 && players.length > 0) {
        pick(players, random).say({ type: 'resume' });
      } else if (chance < 12) {
        vi.advanceTimersByTime(TURN);
      } else {
        const player = actorOf(players);
        if (player && chance < 150) player.say({ type: 'act', action: pick(actionsOf(player), random) });
        else vi.advanceTimersByTime(700);
      }
    }
    happened.matches++;
    happened.timeUps += open.all.reduce((sum, player) => sum + player.count('time-up'), 0);
    happened.handOvers += open.all.some(({ received }) =>
      received.some((message) => message.type === 'room' && message.room.members.some(({ bot }) => bot)),
    )
      ? 1
      : 0;
    // Everything that happened can be played again from what was saved.
    const { record } = open.stored;
    if (!record) throw new Error('Nothing was saved');
    const again = MatchRunner.resume(recordFromText(recordToText(record)), { random, bots: {} });
    expect(again.record.gamePoints).toEqual(record.gamePoints);
    vi.clearAllTimers();
  }
  expect(happened.matches).toBe(60);
  expect(Math.min(happened.timeUps, happened.handOvers, happened.returns)).toBeGreaterThan(20);
});

test('TIME-3: a new match on the same table begins with everyone who is there', () => {
  const { all, asha, ben } = startFour();
  ben.say({ type: 'leave' });
  expect(asha.view.members.find(({ name }) => name === 'Ben')?.bot).toBe(true);
  playToEnd(all.filter((player) => player !== ben));
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  expect(asha.view.members.some(({ bot }) => bot)).toBe(false);
  expect(ben.isIdle).toBe(false);
});

test('TIME-5: someone who only watches is not waited for, and is not the host', () => {
  const { visit, stored } = openRoom();
  const [asha, ben] = [visit('hash-a'), visit('hash-b')];
  asha.sit('Asha', 'south');
  ben.sit('Ben', 'east');
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(0);
  // A bot takes Asha's seat, while Asha still looks on.
  asha.say({ type: 'leave' });
  expect(asha.closed).toBeNull();
  expect(ben.view).toMatchObject({ host: 'east', members: [{ away: false, bot: true }, { bot: false }] });
  playUntil([ben], () => true);
  const clocks = ben.received.filter((message) => message.type === 'clock');
  expect(clocks.at(-1)?.seat ?? null).toBeNull();
  const { length } = stepsOf({ stored });
  vi.advanceTimersByTime(3_600_000);
  expect(stepsOf({ stored })).toHaveLength(length);
  // The next deal starts as soon as Ben is ready.
  playUntilResult([ben]);
  ben.say({ type: 'ready' });
  vi.advanceTimersByTime(0);
  expect(stageOf(ben)?.name).toBe('auction');
});

test('SET-6: against the computer there is no limit', () => {
  const match = new LiveMatch({ people: ['south'], random: seededSource(3), settings: DEFAULT_SETTINGS });
  match.start();
  for (let time = 0; match.look('south').actions.length === 0; time++) {
    if (time > 1000) throw new Error('It is never the turn of South');
    vi.advanceTimersByTime(100);
  }
  const before = match.look('south');
  vi.advanceTimersByTime(3_600_000);
  expect(match.look('south')).toEqual(before);
});
