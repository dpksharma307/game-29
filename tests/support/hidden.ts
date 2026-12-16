import { TRUMPS, type Card } from '../../src/engine/cards';
import { SEATS, type Seat } from '../../src/engine/seats';
import type { MatchState } from '../../src/engine/state';
import type { SeatView } from '../../src/engine/view';
import type { RandomSource } from '../../src/match/random';
import { shuffle } from '../../src/match/shuffle';
import { pick } from './random-play';

/** Changes everything the seat may not know: the other hands, undealt cards, trump and pair offers. */
export function scrambleHidden(state: MatchState, seat: Seat, random: RandomSource): MatchState {
  const { deal } = state;
  if (!deal) return state;
  const others = SEATS.filter((other) => other !== seat);
  let pool = shuffle([...others.flatMap((other) => deal.hands[other]), ...deal.undealt], random);
  const take = (count: number): Card[] => {
    const taken = pool.slice(0, count);
    pool = pool.slice(count);
    return taken;
  };
  const hands = { ...deal.hands };
  for (const other of others) hands[other] = take(deal.hands[other].length);
  const undealt = take(deal.undealt.length);

  let { stage } = deal;
  if (stage.name === 'playing' || stage.name === 'finished') {
    if (!stage.trumpRevealed && stage.bidder !== seat) {
      stage = { ...stage, trump: pick(TRUMPS, random) };
    }
  }
  if (stage.name === 'playing' && stage.pairOfferedTo !== seat) {
    stage = { ...stage, pairOfferedTo: pick([null, ...others], random) };
  }
  return { ...state, deal: { hands, undealt, stage } };
}

/** INV-5: throws if the view holds a card its seat has not seen, or a trump it may not know. */
export function checkViewHidesSecrets(state: MatchState, view: SeatView): void {
  const { deal } = state;
  if (!deal) return;
  // Every piece of text in the view, such as "10♠".
  const seen = new Set(JSON.stringify(view).split('"'));
  const hidden = [
    ...SEATS.filter((seat) => seat !== view.seat).flatMap((seat) => deal.hands[seat]),
    ...deal.undealt,
  ];
  const leaked = hidden.filter((card) => seen.has(card));
  if (leaked.length > 0) throw new Error(`INV-5 broken. ${view.seat} can see ${leaked.join(' ')}.`);

  const { stage } = deal;
  if (stage.name !== 'playing' && stage.name !== 'finished') return;
  if (stage.trumpRevealed || stage.bidder === view.seat) return;
  if (TRUMPS.some((trump) => seen.has(trump))) {
    throw new Error(`INV-5 broken. ${view.seat} can see the choice of trump.`);
  }
}
