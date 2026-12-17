import type { GameEvent } from '../engine/actions';
import type { Card, Suit, Trump } from '../engine/cards';
import type { Seat, Team } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { FinishedView } from '../engine/view';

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

const RANK_NAMES: Readonly<Record<string, string>> = {
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
  A: 'Ace',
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
  return `${RANK_NAMES[rank] ?? rank} of ${SUIT_NAMES[suit]}`;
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

/** Writes cards and suits as words. Screen readers read the symbols badly or not at all. */
export const inWords = (text: string): string =>
  text
    .replace(/(?:10|[789JQKA])[♠♥♦♣]/g, (card) => cardName(card as Card))
    .replace(/[♠♥♦♣]/g, (suit) => SUIT_NAMES[suit as Suit])
    .replace(/\bK and Q\b/g, 'King and Queen');

/** What a screen reader says about an event, including those explained by the result panel. */
export function spokenText(event: GameEvent): string {
  switch (event.type) {
    case 'deal-scored':
      return `Bid ${event.made ? 'made' : 'failed'}. ${TEAM_NAMES[event.team]} needed ${String(event.target)} and took ${pointsText(event.points)}.`;
    case 'deal-cancelled':
      return 'Nobody asked for trump. The deal is cancelled.';
    case 'match-won':
      return `${TEAM_NAMES[event.team]} win the match.`;
    default:
      return inWords(eventText(event));
  }
}

/** The news line while the coin is in the air. It must not name trump yet. */
export const askingText = (seat: Seat): string => `${says(seat, 'ask')} for trump…`;

/** What the coin shows. The bidder chose it earlier, so it does not say that chance did. */
export const revealText = (trump: Trump): string =>
  trump === 'joker' ? 'Joker: no suit is trump' : `Trump is ${SUIT_NAMES[trump]}`;

/** Explains how a finished deal was scored. */
export function resultText(settings: Settings, stage: FinishedView): string {
  if (stage.outcome === 'cancelled') {
    return 'Nobody asked for trump, so the score does not change. The same player deals again.';
  }
  const { bid, bidder, gamePoints, pairDeclaredBy, points, target } = stage;
  const [team, others]: [Team, Team] =
    bidder === 'south' || bidder === 'north'
      ? ['south-north', 'east-west']
      : ['east-west', 'south-north'];
  const change = {
    [1]: ', so they gain 1 game point.',
    [-1]: ', so they lose 1 game point.',
    [-2]: `. That is less than half of their bid of ${String(bid)}, so they lose 2 game points.`,
  }[gamePoints];
  const sentences = [
    `${TEAM_NAMES[team]} needed ${String(target)} and took ${pointsText(points[team])}${change ?? '.'}`,
    `${TEAM_NAMES[others]} took ${String(points[others])}.`,
  ];
  if (settings.lastTrickPoint) sentences.push('The last trick counted 1 extra.');
  if (pairDeclaredBy) {
    sentences.push(
      target === bid
        ? `${SEAT_NAMES[pairDeclaredBy]} declared a pair, but the target was already at its limit.`
        : `${SEAT_NAMES[pairDeclaredBy]} declared a pair, which changed the target from ${String(bid)} to ${String(target)}.`,
    );
  }
  return sentences.join(' ');
}
