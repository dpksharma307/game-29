import type { Action } from '../../src/engine/actions';
import type { Card, Trump } from '../../src/engine/cards';
import { applyAction, legalActions, newMatch } from '../../src/engine/match';
import { SEATS, type Seat } from '../../src/engine/seats';
import { DEFAULT_SETTINGS, type Settings } from '../../src/engine/settings';
import type { Deal, Finished, MatchState, Playing } from '../../src/engine/state';
import { deepFreeze } from './freeze';

export const cards = (text: string) => text.split(' ') as Card[];

// The hands of the complete deal in rules.md, where South deals and East is
// served first. Packets of four, in the order they are dealt.
export const WRITTEN_DECK = [
  '9♠ K♠ 8♥ J♠',
  'A♥ 10♥ J♦ A♠',
  '8♣ A♦ Q♣ 8♠',
  '9♥ J♥ 7♠ 9♣',
  'Q♠ K♥ 10♦ A♣',
  '8♦ 10♣ 7♥ K♦',
  'K♣ Q♥ J♣ 7♣',
  'Q♦ 7♦ 9♦ 10♠',
].flatMap(cards);

export function dealOf(state: MatchState): Deal {
  if (!state.deal) throw new Error('There is no deal');
  return state.deal;
}

/** The one seat with something to do. */
export function seatToAct(state: MatchState): Seat {
  const seats = SEATS.filter((seat) => legalActions(state, seat).length > 0);
  const [seat] = seats;
  if (!seat || seats.length > 1) throw new Error(`Seats able to act: ${seats.join(', ') || 'none'}`);
  return seat;
}

/** Applies an action that must be accepted. */
export function act(state: MatchState, seat: Seat, action: Action): MatchState {
  const result = applyAction(state, seat, action);
  if (!result.ok) throw new Error(`${seat} was refused with ${result.refusal.id}`);
  return result.state;
}

/** Plays out the calls of an auction, such as "east 16" or "west pass". */
export function call(state: MatchState, ...calls: string[]): MatchState {
  return calls.reduce((current, text) => {
    const [seat, what] = text.split(' ') as [Seat, string];
    return act(current, seat, what === 'pass' ? { type: 'pass' } : { type: 'bid', bid: Number(what) });
  }, state);
}

/** The shortest way to the second part of a deal: three passes, spades and no double. */
export function finishAuction(state: MatchState): MatchState {
  let current = state;
  while (dealOf(current).stage.name === 'auction') {
    current = act(current, seatToAct(current), { type: 'pass' });
  }
  current = act(current, seatToAct(current), { type: 'choose-trump', trump: '♠' });
  while (dealOf(current).stage.name === 'doubling') {
    current = act(current, seatToAct(current), { type: 'decline-double' });
  }
  return current;
}

export function playingOf(state: MatchState): Playing {
  const { stage } = dealOf(state);
  if (stage.name !== 'playing') throw new Error(`The stage is ${stage.name}`);
  return stage;
}

export function finishedOf(state: MatchState): Finished {
  const { stage } = dealOf(state);
  if (stage.name !== 'finished') throw new Error(`The stage is ${stage.name}`);
  return stage;
}

interface Position {
  hands: Partial<Record<Seat, string>>;
  trump: Trump;
  settings?: Partial<Settings>;
  stage?: Partial<Playing>;
}

/** A position in the middle of play, with only the cards that matter. South leads by default. */
export function position({ hands, trump, settings, stage }: Position): MatchState {
  const hand = (seat: Seat) => (hands[seat] ? cards(hands[seat]) : []);
  return deepFreeze({
    ...newMatch({ ...DEFAULT_SETTINGS, ...settings }, 'south'),
    deal: {
      hands: { south: hand('south'), east: hand('east'), north: hand('north'), west: hand('west') },
      undealt: [],
      stage: {
        name: 'playing',
        bidder: 'south',
        bid: 16,
        stakes: 1,
        target: stage?.bid ?? 16,
        pairDeclaredBy: null,
        pairOfferedTo: null,
        trump,
        trumpRevealed: false,
        turn: 'south',
        mustPlayTrump: false,
        trick: [],
        tricks: [],
        ...stage,
      },
    },
  });
}

/** Plays moves such as "east 7♠" or "east ask". The result is frozen. */
export function move(state: MatchState, ...moves: string[]): MatchState {
  return moves.reduce((current, text) => {
    const [seat, what] = text.split(' ') as [Seat, string];
    const action: Action =
      what === 'ask'
        ? { type: 'ask-for-trump' }
        : what === 'declare'
          ? { type: 'declare-pair' }
          : what === 'decline'
            ? { type: 'decline-pair' }
            : { type: 'play', card: what as Card };
    return deepFreeze(act(current, seat, action));
  }, state);
}

/** Plays to the end of the deal without ever asking for trump, so the deal is cancelled. */
export function finishQuietly(state: MatchState): MatchState {
  let current = state;
  while (dealOf(current).stage.name !== 'finished') {
    const seat = seatToAct(current);
    const card = legalActions(current, seat).find((action) => action.type === 'play');
    if (!card) throw new Error('No card to play');
    current = act(current, seat, card);
  }
  return current;
}

/** The moves of the complete deal in rules.md, one line per trick. */
export const WRITTEN_TRICKS = [
  ['east 8♥', 'north A♥', 'west Q♥', 'south 9♥'],
  ['south J♥', 'east K♥', 'north 10♥', 'west ask', 'west 8♠', 'east declare'],
  ['west J♣', 'south 9♣', 'east A♣', 'north 10♣'],
  ['west 7♣', 'south 10♠', 'east J♠', 'north 7♥'],
  ['east Q♠', 'north A♠', 'west 8♣', 'south 7♠'],
  ['north J♦', 'west A♦', 'south 9♦', 'east 10♦'],
  ['north 8♦', 'west Q♣', 'south 7♦', 'east 9♠'],
  ['east K♠', 'north K♦', 'west K♣', 'south Q♦'],
];
