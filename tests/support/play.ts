import type { Action } from '../../src/engine/actions';
import type { Card } from '../../src/engine/cards';
import { applyAction, legalActions } from '../../src/engine/match';
import { SEATS, type Seat } from '../../src/engine/seats';
import type { Deal, MatchState } from '../../src/engine/state';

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

/** The shortest way to the second part of a deal: three passes, then spades. */
export function finishAuction(state: MatchState): MatchState {
  let current = state;
  while (dealOf(current).stage.name === 'auction') {
    current = act(current, seatToAct(current), { type: 'pass' });
  }
  return act(current, seatToAct(current), { type: 'choose-trump', suit: '♠' });
}
