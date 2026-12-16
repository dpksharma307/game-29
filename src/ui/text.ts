import type { GameEvent } from '../engine/actions';
import type { Card, Suit, Trump } from '../engine/cards';
import type { Seat, Team } from '../engine/seats';

export const SEAT_NAMES: Readonly<Record<Seat, string>> = {
  south: 'You',
  east: 'East',
  north: 'North',
  west: 'West',
};

export const TEAM_NAMES: Readonly<Record<Team, string>> = {
  'south-north': 'You and North',
  'east-west': 'East and West',
};

const SUIT_NAMES: Readonly<Record<Suit, string>> = {
  '♠': 'spades',
  '♥': 'hearts',
  '♦': 'diamonds',
  '♣': 'clubs',
};

/** Splits a card such as "10♥" into the parts to draw. */
export const faceOf = (card: Card) => ({
  rank: card.slice(0, -1),
  suit: card.slice(-1) as Suit,
});

export const isRed = (suit: Suit) => suit === '♥' || suit === '♦';

export const trumpName = (trump: Trump) => (trump === 'joker' ? 'Joker' : SUIT_NAMES[trump]);

/** A suit as its symbol, and Joker as a word. */
export const trumpText = (trump: Trump) => (trump === 'joker' ? 'Joker' : trump);

export function cardName(card: Card): string {
  const { rank, suit } = faceOf(card);
  return `${rank} of ${SUIT_NAMES[suit]}`;
}

/** "You bid", but "East bids". */
const says = (seat: Seat, verb: string) =>
  `${SEAT_NAMES[seat]} ${seat === 'south' ? verb : /(s|ss|sh|ch)$/.test(verb) ? `${verb}es` : `${verb}s`}`;

export const pointsText = (points: number) => `${String(points)} ${points === 1 ? 'point' : 'points'}`;

export function eventText(event: GameEvent): string {
  switch (event.type) {
    case 'bid':
      return `${says(event.seat, 'bid')} ${String(event.bid)}.`;
    case 'passed':
      return `${says(event.seat, 'pass')}.`;
    case 'auction-won':
      return `${says(event.seat, 'win')} the auction at ${String(event.bid)}.`;
    case 'trump-chosen':
      return `${says(event.seat, 'choose')} trump in secret.`;
    case 'cards-dealt':
      return 'Everyone gets four more cards.';
    case 'trump-revealed':
      return `${says(event.seat, 'ask')} for trump. It is ${trumpText(event.trump)}${event.trump === 'joker' ? ', so no suit is trump' : ''}.`;
    case 'card-played':
      return `${says(event.seat, 'play')} ${event.card}.`;
    case 'trick-won':
      return `${says(event.seat, 'win')} the trick, worth ${pointsText(event.points)}.`;
    case 'pair-declared':
      return `${says(event.seat, 'declare')} the pair. The target is now ${String(event.target)}.`;
    case 'deal-cancelled':
    case 'deal-scored':
    case 'match-won':
      return ''; // The result panel explains these.
  }
}
