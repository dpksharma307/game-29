import { expect, test } from 'vitest';
import { strategicBot } from '../../src/bots/strategic';
import type { Action } from '../../src/engine/actions';
import { DECK, type Trump } from '../../src/engine/cards';
import { legalActions, newMatch, startDeal } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { MatchState, Playing, Trick } from '../../src/engine/state';
import { viewFor } from '../../src/engine/view';
import { act, call, cards, dealOf, move, position, seatToAct } from '../support/play';

/** What the bot does when it is asked to act in this state. */
function choice(state: MatchState): Action {
  const seat = seatToAct(state);
  const actions = legalActions(state, seat);
  const action = strategicBot(viewFor(state, seat), actions);
  expect(actions).toContainEqual(action);
  return action;
}

const plays = (card: string) => ({ type: 'play', card });
const ASK = { type: 'ask-for-trump' };

/** South leads and the bot, in West, plays last. North is its left-hand opponent and East its partner. */
function westLast(
  hands: Record<Seat, string>,
  moves: string[],
  stage: Partial<Playing> = {},
): MatchState {
  return move(position({ trump: '♠', hands, stage: { bidder: 'south', ...stage } }), ...moves);
}

/** An earlier trick, so that its cards count as played. */
function earlier(text: string, winner: Seat): Trick {
  const seats = ['south', 'east', 'north', 'west'] as const;
  return {
    winner,
    cards: cards(text).map((card, index) => ({ seat: seats[index] ?? 'south', card, trumpPower: false })),
  };
}

test('BOT-1: adds a point when the partner is winning', () => {
  const state = westLast({ south: '8♥ 7♣', east: 'J♥ 8♣', north: 'Q♥ 9♣', west: 'A♥ 7♥' }, [
    'south 8♥',
    'east J♥',
    'north Q♥',
  ]);
  expect(choice(state)).toEqual(plays('A♥'));
});

test('BOT-2: gives nothing when an opponent is winning', () => {
  const state = westLast({ south: 'J♥ 7♣', east: 'Q♥ 8♣', north: 'K♥ 9♣', west: '10♥ 8♥' }, [
    'south J♥',
    'east Q♥',
    'north K♥',
  ]);
  expect(choice(state)).toEqual(plays('8♥'));
});

test('BOT-3: wins cheaply and keeps the J', () => {
  const state = westLast(
    { south: '8♥ 7♣ 7♦', east: 'Q♥ 8♣ 8♦', north: 'K♥ 9♣ 9♦', west: 'J♥ A♥ 10♣' },
    ['south 8♥', 'east Q♥', 'north K♥'],
  );
  expect(choice(state)).toEqual(plays('A♥'));
});

test('BOT-4: adds a point to the partner’s trick without asking for trump, and keeps the J', () => {
  const state = westLast(
    { south: '8♥ 7♣ 8♦', east: 'J♥ 8♣ 9♦', north: 'Q♥ 9♣ Q♦', west: '10♦ 7♦ J♣' },
    ['south 8♥', 'east J♥', 'north Q♥'],
  );
  expect(choice(state)).toEqual(plays('10♦'));
});

test.each(['7♦ 8♦ 7♣', '10♦ J♣ 8♠', 'J♦ J♣ J♠', 'A♣ 10♣ 7♣'])(
  'BOT-5: asks for trump when an opponent is winning 3 points, holding %s',
  (west) => {
    const state = westLast({ south: 'J♥ 9♣ 9♦', east: 'Q♥ 8♣ K♦', north: 'K♥ Q♣ Q♦', west }, [
      'south J♥',
      'east Q♥',
      'north K♥',
    ]);
    expect(choice(state)).toEqual(ASK);
  },
);

test('BOT-6: as bidder, wins with the cheapest trump after asking', () => {
  const state = westLast(
    { south: 'J♥ 9♣', east: 'Q♥ 8♣', north: 'K♥ Q♣', west: '8♠ J♠' },
    ['south J♥', 'east Q♥', 'north K♥'],
    { bidder: 'west' },
  );
  expect(choice(state)).toEqual(ASK);
  expect(choice(move(state, 'west ask'))).toEqual(plays('8♠'));
});

test('BOT-7: does not beat a partner who has trumped', () => {
  const state = westLast(
    { south: 'J♥ 9♣', east: '8♠ 8♣', north: 'K♥ Q♣', west: '9♠ 7♦' },
    ['south J♥', 'east 8♠', 'north K♥'],
    { trumpRevealed: true },
  );
  expect(choice(state)).toEqual(plays('7♦'));
});

test('BOT-8: wastes neither a trump nor a point on a lost trick', () => {
  const state = westLast(
    { south: 'J♥ 9♣ 8♣', east: 'Q♥ 8♦ 7♣', north: '9♠ Q♣ K♣', west: '10♠ 7♦ A♦' },
    ['south J♥', 'east Q♥', 'north 9♠'],
    { trumpRevealed: true },
  );
  expect(choice(state)).toEqual(plays('7♦'));
});

/** The bot in West is on lead with three cards. */
const westLeads = (west: string, stage: Partial<Playing> = {}) =>
  position({
    trump: '♠',
    hands: { south: '8♥ 10♦ Q♣', east: 'Q♥ 8♦ 7♣', north: 'K♥ Q♦ K♣', west },
    stage: { turn: 'west', bidder: 'south', ...stage },
  });

test('BOT-9: leads a J that nothing in its suit can beat', () => {
  expect(choice(westLeads('J♥ 7♦ 8♣'))).toEqual(plays('J♥'));
});

test('BOT-10: does not lead a 9 while the J of its suit is out', () => {
  expect(choice(westLeads('9♥ 7♦ 8♣'))).not.toEqual(plays('9♥'));
});

test('BOT-11: leads a 9 once the J has been played and no trumps are left', () => {
  const state = westLeads('9♥ 7♦', {
    trumpRevealed: true,
    tricks: [
      earlier('J♥ 7♥ 10♥ A♥', 'south'),
      earlier('J♠ 7♠ 10♠ A♠', 'south'),
      earlier('9♠ 8♠ K♠ Q♠', 'south'),
    ],
  });
  expect(choice(state)).toEqual(plays('9♥'));
});

const offered = (bidder: Seat, target: number) =>
  position({
    trump: '♠',
    hands: { west: 'K♠ Q♠ 7♦' },
    stage: { trumpRevealed: true, bidder, bid: target, target, turn: 'east', pairOfferedTo: 'west' },
  });

test('BOT-12: declares a pair that changes the target, for either side', () => {
  expect(choice(offered('east', 20))).toEqual({ type: 'declare-pair' });
  expect(choice(offered('south', 20))).toEqual({ type: 'declare-pair' });
});

test('BOT-13: keeps a pair secret when it would not change the target', () => {
  expect(choice(offered('east', 16))).toEqual({ type: 'decline-pair' });
  expect(choice(offered('south', 28))).toEqual({ type: 'decline-pair' });
});

/** A new deal by South in which East, who speaks first, holds these four cards. */
function eastHolds(text: string): MatchState {
  const hand = cards(text);
  const deck = [...hand, ...DECK.filter((card) => !hand.includes(card))];
  return startDeal(newMatch(DEFAULT_SETTINGS, 'south'), deck);
}

test('BOT-14: passes with a poor hand', () => {
  expect(choice(eastHolds('7♥ 8♦ Q♣ K♥'))).toEqual({ type: 'pass' });
});

test('BOT-15: bids with a strong hand, and makes its long suit trump', () => {
  const state = eastHolds('J♠ 9♠ A♠ J♥');
  expect(choice(state)).toEqual({ type: 'bid', bid: 16 });
  const won = call(state, 'east 16', 'north pass', 'west pass', 'south pass');
  expect(choice(won)).toEqual({ type: 'choose-trump', trump: '♠' });
});

test('BOT-16: leaves the bid to the partner with an ordinary hand', () => {
  const start = eastHolds('J♥ 10♦ 8♣ 7♠');
  // East's partner West bids 17, and the auction comes back to East.
  const state = call(start, 'east 16', 'north pass', 'west 17', 'south pass');
  expect(choice(state)).toEqual({ type: 'pass' });
});

test('BOT-16: outbids an opponent with a hand that leaves the same bid to a partner', () => {
  const start = eastHolds('J♥ 9♥ 8♣ 7♠');
  const opponentBids = call(start, 'east 16', 'north 17', 'west pass', 'south pass');
  const partnerBids = call(start, 'east 16', 'north pass', 'west 17', 'south pass');
  expect(choice(opponentBids)).toEqual({ type: 'bid', bid: 18 });
  expect(choice(partnerBids)).toEqual({ type: 'pass' });
});

test('BOT-17: chooses Joker with a J in three suits and a low card in the fourth', () => {
  const won = call(eastHolds('J♥ J♦ J♣ 7♠'), 'east 16', 'north pass', 'west pass', 'south pass');
  expect(choice(won)).toEqual({ type: 'choose-trump', trump: 'joker' });
});

test('BOT-18: with Joker, keeps its J when it cannot win the trick', () => {
  const state = move(
    position({
      trump: 'joker',
      hands: { south: 'J♥ 9♣ 8♣', east: 'Q♥ 8♦ 7♣', north: 'K♥ Q♣ K♣', west: 'J♠ 7♦ A♦' },
      stage: { bidder: 'south', trumpRevealed: true },
    }),
    'south J♥',
    'east Q♥',
    'north K♥',
  );
  expect(choice(state)).toEqual(plays('7♦'));
});

test('the same view always gives the same choice', () => {
  const state = westLeads('A♥ 9♦ 8♣');
  expect(choice(state)).toEqual(choice(state));
});

/** A deal with doubling on, in which East wins the auction. South is asked second. */
function doubled(hands: Record<Seat, string>, bid: number, trump: Trump, answers: string[]): MatchState {
  const first = (['east', 'north', 'west', 'south'] as const).flatMap((seat) => cards(hands[seat]));
  const deck = [...first, ...DECK.filter((card) => !first.includes(card))];
  let state = startDeal(newMatch({ ...DEFAULT_SETTINGS, doubling: true }, 'south'), deck);
  state = call(state, `east ${String(bid)}`);
  while (dealOf(state).stage.name === 'auction') state = call(state, `${seatToAct(state)} pass`);
  state = act(state, 'east', { type: 'choose-trump', trump });
  for (const answer of answers) state = act(state, seatToAct(state), { type: answer } as Action);
  return state;
}

const WEAK = { north: '7♥ 8♥ 7♦ 8♦', south: '7♣ 8♣ Q♦ K♦', west: 'Q♥ K♥ Q♣ K♣', east: 'A♠ 10♠ K♠ Q♠' };
const no = { type: 'decline-double' };

test('BOT-19: doubles with two Js, and not with one', () => {
  expect(choice(doubled(WEAK, 18, '♠', []))).toEqual(no);
  expect(choice(doubled({ ...WEAK, north: 'J♥ 9♥ A♥ 8♦' }, 20, '♠', []))).toEqual(no);
  expect(choice(doubled({ ...WEAK, north: 'J♥ 8♥ J♦ 8♦' }, 18, '♠', []))).toEqual({ type: 'double' });
  // The second defender decides by their own cards.
  expect(choice(doubled({ ...WEAK, south: 'J♣ 8♣ J♦ K♦' }, 18, '♠', ['decline-double']))).toEqual({ type: 'double' });
});

test('BOT-20: doubles a bid that hardly any hand can make', () => {
  expect(choice(doubled({ ...WEAK, north: 'J♥ 8♥ 7♦ 8♦' }, 21, '♠', []))).toEqual(no);
  expect(choice(doubled({ ...WEAK, north: 'J♥ 8♥ 7♦ 8♦' }, 22, '♠', []))).toEqual({ type: 'double' });
  expect(choice(doubled(WEAK, 22, '♠', []))).toEqual(no);
  expect(choice(doubled(WEAK, 23, '♠', []))).toEqual({ type: 'double' });
});

test('BOT-21: redoubles only with four trumps and the two best, or with two Js as the partner', () => {
  const strong = { ...WEAK, east: 'J♠ 9♠ K♠ Q♠' };
  expect(choice(doubled(strong, 18, '♠', ['double']))).toEqual({ type: 'redouble' });
  expect(choice(doubled(WEAK, 18, '♠', ['double']))).toEqual(no);
  expect(choice(doubled(strong, 18, 'joker', ['double']))).toEqual(no);
  expect(choice(doubled(WEAK, 18, '♠', ['double', 'decline-double']))).toEqual(no);
  const helped = { ...WEAK, west: 'J♥ K♥ J♣ K♣' };
  expect(choice(doubled(helped, 18, '♠', ['double', 'decline-double']))).toEqual({ type: 'redouble' });
});
