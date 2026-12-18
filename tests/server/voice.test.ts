import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CLOSE, MAX_SIGNAL_LENGTH, type Signal } from '../../src/match/protocol';
import { openRoom, seatFour, type Visitor } from '../support/room';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const OFFER: Signal = { kind: 'offer', sdp: 'v=0' };

const join = (visitor: Visitor) => {
  visitor.say({ type: 'talk', muted: false });
  const talker = visitor.view.talkers?.find(({ seat }) => seat === visitor.view.you);
  if (!talker) throw new Error('Not talking');
  return talker.id;
};
const talkers = (visitor: Visitor) =>
  visitor.view.talkers?.map(({ seat, muted }) => `${seat ?? 'spectator'}${muted ? ' muted' : ''}`);

test('everyone sees who talks and who is muted, also those who do not talk', () => {
  const { asha, ben, chitra, all } = seatFour(undefined, undefined, true);
  expect(talkers(asha)).toEqual([]);
  const id = join(asha);
  join(ben);
  for (const player of all) expect(talkers(player)).toEqual(['south', 'east']);
  asha.say({ type: 'talk', muted: true });
  for (const player of all) expect(talkers(player)).toEqual(['south muted', 'east']);
  // Muting does not start a new connection.
  expect(chitra.view.talkers?.[0]?.id).toBe(id);
  ben.say({ type: 'stop-talking' });
  for (const player of all) expect(talkers(player)).toEqual(['south muted']);
  expect(join(ben)).not.toBe(id);
});

test('talking goes on when the match starts, and ends with the connection or the seat', () => {
  const { room, visit, asha, ben, chitra } = seatFour(undefined, undefined, true);
  for (const player of [asha, ben, chitra]) join(player);
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  expect(talkers(ben)).toEqual(['south', 'east', 'north']);
  room.disconnect('hash-a', asha);
  expect(talkers(ben)).toEqual(['east', 'north']);
  // Coming back does not turn the microphone on by itself.
  const back = visit('hash-a');
  expect(talkers(back)).toEqual(['east', 'north']);
  chitra.say({ type: 'leave' });
  expect(talkers(back)).toEqual(['east']);
});

test('connection messages reach only the talker they are for', () => {
  const { visit, asha, ben, chitra, dev } = seatFour(undefined, undefined, true);
  const guest = visit('hash-g');
  const [a, b, c] = [join(asha), join(ben), join(chitra)];
  asha.say({ type: 'signal', to: b, signal: OFFER });
  expect(ben.last('signal')).toEqual({ type: 'signal', from: a, signal: OFFER });
  for (const other of [asha, chitra, dev, guest]) expect(other.count('signal')).toBe(0);
  // Someone who has not joined, has no seat, or writes to nobody.
  dev.say({ type: 'signal', to: b, signal: OFFER });
  guest.say({ type: 'talk', muted: false });
  guest.say({ type: 'signal', to: b, signal: OFFER });
  for (const to of [a, 'north', 'hash-c', '']) asha.say({ type: 'signal', to, signal: OFFER });
  expect(ben.count('signal')).toBe(1);
  // After joining again, what was meant for the earlier connection goes nowhere.
  chitra.say({ type: 'stop-talking' });
  asha.say({ type: 'signal', to: c, signal: OFFER });
  join(chitra);
  asha.say({ type: 'signal', to: c, signal: OFFER });
  expect(talkers(asha)).toEqual(['south', 'east', 'north']);
  for (const other of [asha, chitra, dev, guest]) expect(other.count('signal')).toBe(0);
});

test('a guest who takes a seat can talk only after that', () => {
  const { visit } = openRoom(undefined, false, 3, {}, true);
  const guest = visit('hash-g');
  guest.say({ type: 'talk', muted: false });
  guest.sit('Guest', 'west');
  expect(talkers(guest)).toEqual([]);
  join(guest);
  expect(talkers(guest)).toEqual(['west']);
});

test('nonsense and messages that are too long are ignored, and far too many end the connection', () => {
  const { asha, ben } = seatFour(undefined, undefined, true);
  join(asha);
  const to = join(ben);
  const long = { kind: 'offer', sdp: 'x'.repeat(MAX_SIGNAL_LENGTH) };
  for (const signal of [long, {}, null, { kind: 'other', sdp: '' }, { kind: 'offer', sdp: 1 }]) {
    asha.say(JSON.stringify({ type: 'signal', to, signal }));
  }
  asha.say('{"type":"signal","signal":{"kind":"offer","sdp":""}}');
  asha.say('{"type":"talk"}');
  asha.say(JSON.stringify({ type: 'talk', muted: true, more: 'x'.repeat(2000) }));
  expect(ben.count('signal')).toBe(0);
  expect(talkers(ben)).toEqual(['south', 'east']);
  // Nothing else in a message gets through.
  asha.say(JSON.stringify({ type: 'signal', to, from: 'x', more: 1, signal: { ...OFFER, more: 1 } }));
  expect(ben.last('signal').signal).toEqual(OFFER);
  expect(ben.last('signal').from).not.toBe('x');
  for (let count = 0; count < 40; count++) asha.say({ type: 'signal', to, signal: OFFER });
  expect(asha.closed).toBe(CLOSE.tooMany);
  expect(talkers(ben)).toEqual(['east']);
});

test('with voice switched off, nobody can talk and the match goes on', () => {
  const { asha, ben } = seatFour();
  asha.say({ type: 'talk', muted: false });
  ben.say({ type: 'talk', muted: false });
  expect(ben.view).not.toHaveProperty('talkers');
  expect([asha.talker, ben.talker]).toEqual([null, null]);
  asha.say({ type: 'start' });
  vi.advanceTimersByTime(1);
  expect(ben.view.started).toBe(true);
});
