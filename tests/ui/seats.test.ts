import { expect, test } from 'vitest';
import { nextSeat, SEATS, teamOf, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { FinishedView } from '../../src/engine/view';
import { positionOf, seatFromAddress, seatsFrom, teamsFrom } from '../../src/ui/seats';
import { askingText, eventText, resultText, seatName, spokenText, teamName } from '../../src/ui/text';

test.each(SEATS)('TABLE-3: from %s, the others sit where they would at a real table', (you) => {
  const right = nextSeat(you, 'counter-clockwise');
  const partner = nextSeat(right, 'counter-clockwise');
  const left = nextSeat(you, 'clockwise');
  expect(teamOf(partner)).toBe(teamOf(you));
  expect(positionOf(you, you)).toBe('bottom');
  expect(positionOf(right, you)).toBe('right');
  expect(positionOf(partner, you)).toBe('top');
  expect(positionOf(left, you)).toBe('left');
  expect(seatsFrom(you)).toEqual([you, right, partner, left]);
});

test.each(SEATS)('MATCH-6: from %s, the own team comes first and keeps its name', (you) => {
  const [own, other] = teamsFrom(you);
  expect(own).toBe(teamOf(you));
  expect(other).not.toBe(own);
  expect(teamName(own, { seat: you })).toMatch(/^You and /);
  expect(teamName(other, { seat: you })).not.toContain('You');
});

test.each<[Seat, string, string]>([
  ['south', 'You and North', 'East and West'],
  ['east', 'You and West', 'South and North'],
  ['north', 'You and South', 'East and West'],
  ['west', 'You and East', 'South and North'],
])('from %s the teams are "%s" and "%s"', (you, own, other) => {
  expect(teamsFrom(you).map((team) => teamName(team, { seat: you }))).toEqual([own, other]);
});

test.each(SEATS)('%s is "You" only to themselves', (seat) => {
  for (const viewer of SEATS) {
    const you = { seat: viewer };
    const name = seatName(seat, you);
    expect(name === 'You').toBe(seat === viewer);
    const verb = seat === viewer ? '' : 's';
    expect(eventText({ type: 'bid', seat, bid: 18 }, you)).toBe(`${name} bid${verb} 18.`);
    expect(askingText(seat, you)).toBe(`${name} ask${verb} for trump…`);
    expect(spokenText({ type: 'card-played', seat, card: 'J♠' }, you)).toBe(
      `${name} play${verb} Jack of spades.`,
    );
  }
});

test('a result reads right from West, whose partner is East', () => {
  const stage: FinishedView = {
    name: 'finished',
    bidder: 'west',
    bid: 18,
    stakes: 1,
    target: 18,
    trump: '♠',
    trumpRevealed: true,
    pairDeclaredBy: 'south',
    tricks: [],
    points: { 'south-north': 7, 'east-west': 21 },
    outcome: 'made',
    gamePoints: 1,
  };
  const text = (you: Seat) => resultText(DEFAULT_SETTINGS, stage, { seat: you });
  expect(text('west')).toContain('You and East needed 18 and took 21 points');
  expect(text('west')).toContain('South and North took 7.');
  expect(text('west')).toContain('South declared a pair');
  expect(text('south')).toContain('East and West needed 18 and took 21 points');
  expect(text('south')).toContain('You declared a pair');
  expect(
    spokenText({ type: 'match-won', team: 'east-west' }, { seat: 'east' }),
  ).toBe('You and West win the match.');
});

test('an address names a seat, and anything else means South', () => {
  for (const seat of SEATS) expect(seatFromAddress(`?seat=${seat}`)).toBe(seat);
  for (const search of ['', '?seat=', '?seat=up', '?seat=constructor']) {
    expect(seatFromAddress(search)).toBe('south');
  }
});
