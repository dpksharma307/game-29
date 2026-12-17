import type { GameEvent } from '../engine/actions';
import type { Card, Suit, Trump } from '../engine/cards';
import type { Seat, Team } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { FinishedView } from '../engine/view';
import { membersOf, teamsFrom } from './seats';

const SEAT_NAMES: Readonly<Record<Seat, string>> = {
  south: 'South',
  east: 'East',
  north: 'North',
  west: 'West',
};

/** The name on the table, which is the same for everyone. */
export const compassName = (seat: Seat) => SEAT_NAMES[seat];

/** What a player calls a seat: "You" for their own. */
export const seatName = (seat: Seat, you: Seat) => (seat === you ? 'You' : SEAT_NAMES[seat]);

/** "You and North" for your own team, but "East and West" for the other. */
export function teamName(team: Team, you: Seat): string {
  const members = membersOf(team);
  // You are named first, wherever you sit.
  const others = members.filter((seat) => seat !== you).map(compassName);
  return (others.length < members.length ? ['You', ...others] : others).join(' and ');
}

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
const says = (seat: Seat, you: Seat, verb: string) =>
  `${seatName(seat, you)} ${seat === you ? verb : /(s|ss|sh|ch)$/.test(verb) ? `${verb}es` : `${verb}s`}`;

export const pointsText = (points: number) => `${String(points)} ${points === 1 ? 'point' : 'points'}`;

export function eventText(event: GameEvent, you: Seat): string {
  switch (event.type) {
    case 'bid':
      return `${says(event.seat, you, 'bid')} ${String(event.bid)}.`;
    case 'passed':
      return `${says(event.seat, you, 'pass')}.`;
    case 'auction-won':
      return `${says(event.seat, you, 'win')} the auction at ${String(event.bid)}.`;
    case 'trump-chosen':
      return `${says(event.seat, you, 'choose')} trump in secret.`;
    case 'cards-dealt':
      return 'Everyone gets four more cards.';
    case 'trump-revealed':
      return `${says(event.seat, you, 'ask')} for trump. It is ${trumpText(event.trump)}${event.trump === 'joker' ? ', so no suit is trump' : ''}.`;
    case 'card-played':
      return `${says(event.seat, you, 'play')} ${event.card}.`;
    case 'trick-won':
      return `${says(event.seat, you, 'win')} the trick, worth ${pointsText(event.points)}.`;
    case 'pair-declared':
      return `${says(event.seat, you, 'declare')} the pair. The target is now ${String(event.target)}.`;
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
export function spokenText(event: GameEvent, you: Seat): string {
  switch (event.type) {
    case 'deal-scored':
      return `Bid ${event.made ? 'made' : 'failed'}. ${teamName(event.team, you)} needed ${String(event.target)} and took ${pointsText(event.points)}.`;
    case 'deal-cancelled':
      return 'Nobody asked for trump. The deal is cancelled.';
    case 'match-won':
      return `${teamName(event.team, you)} win the match.`;
    default:
      return inWords(eventText(event, you));
  }
}

/** The news line while the coin is in the air. It must not name trump yet. */
export const askingText = (seat: Seat, you: Seat): string => `${says(seat, you, 'ask')} for trump…`;

/** What the coin shows. The bidder chose it earlier, so it does not say that chance did. */
export const revealText = (trump: Trump): string =>
  trump === 'joker' ? 'Joker: no suit is trump' : `Trump is ${SUIT_NAMES[trump]}`;

/** Explains how a finished deal was scored. */
export function resultText(settings: Settings, stage: FinishedView, you: Seat): string {
  if (stage.outcome === 'cancelled') {
    return 'Nobody asked for trump, so the score does not change. The same player deals again.';
  }
  const { bid, bidder, gamePoints, pairDeclaredBy, points, target } = stage;
  const [team, others] = teamsFrom(bidder);
  const change = {
    [1]: ', so they gain 1 game point.',
    [-1]: ', so they lose 1 game point.',
    [-2]: `. That is less than half of their bid of ${String(bid)}, so they lose 2 game points.`,
  }[gamePoints];
  const sentences = [
    `${teamName(team, you)} needed ${String(target)} and took ${pointsText(points[team])}${change ?? '.'}`,
    `${teamName(others, you)} took ${String(points[others])}.`,
  ];
  if (settings.lastTrickPoint) sentences.push('The last trick counted 1 extra.');
  if (pairDeclaredBy) {
    sentences.push(
      target === bid
        ? `${seatName(pairDeclaredBy, you)} declared a pair, but the target was already at its limit.`
        : `${seatName(pairDeclaredBy, you)} declared a pair, which changed the target from ${String(bid)} to ${String(target)}.`,
    );
  }
  return sentences.join(' ');
}
