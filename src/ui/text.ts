import type { GameEvent } from '../engine/actions';
import type { Card, Suit, Trump } from '../engine/cards';
import type { Seat, Team } from '../engine/seats';
import type { Settings } from '../engine/settings';
import type { FinishedView } from '../engine/view';
import type { Said } from '../match/online';
import type { Phrase } from '../match/protocol';
import { membersOf, teamsFrom } from './seats';

const SEAT_NAMES: Readonly<Record<Seat, string>> = {
  south: 'South',
  east: 'East',
  north: 'North',
  west: 'West',
};

// Invisible characters that keep a name's direction apart from the sentence around it.
// Made from numbers, so that the published code contains no invisible characters.
const ISOLATE = String.fromCodePoint(0x2068);
const END_ISOLATE = String.fromCodePoint(0x2069);

/** Who is looking, and what the people at the table are called. */
export interface Viewer {
  readonly seat: Seat;
  /** Online, the names of the people. Bots have none. */
  readonly names?: Names;
}

export type Names = Readonly<Partial<Record<Seat, string>>>;

/** The name on the table, which is the same for everyone. */
export const compassName = (seat: Seat) => SEAT_NAMES[seat];

/** Keeps a name that is written from right to left from turning the words around it. */
const isolated = (name: string) =>
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(name)
    ? `${ISOLATE}${name}${END_ISOLATE}`
    : name;

/** A person's name, or the seat of a bot. */
const callName = (seat: Seat, { names }: Viewer) => {
  const name = names?.[seat];
  return name === undefined ? SEAT_NAMES[seat] : isolated(name);
};

/** What stands at a seat: "East", or online "Asha, East" and "East, Bot". */
export function seatLabel(seat: Seat, names?: Names): string {
  if (!names) return SEAT_NAMES[seat];
  const name = names[seat];
  return name === undefined ? `${SEAT_NAMES[seat]}, Bot` : `${isolated(name)}, ${SEAT_NAMES[seat]}`;
}

/** What a player calls a seat: "You" for their own. */
export const seatName = (seat: Seat, viewer: Viewer) =>
  seat === viewer.seat ? 'You' : callName(seat, viewer);

/** "You and North" for your own team, but "East and West" for the other. */
export function teamName(team: Team, viewer: Viewer): string {
  const members = membersOf(team);
  // You are named first, wherever you sit.
  const others = members.filter((seat) => seat !== viewer.seat).map((seat) => callName(seat, viewer));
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
const says = (seat: Seat, you: Viewer, verb: string) =>
  `${seatName(seat, you)} ${seat === you.seat ? verb : /(s|ss|sh|ch)$/.test(verb) ? `${verb}es` : `${verb}s`}`;

/** "You do not", but "East does not". */
const doesNot = (seat: Seat, you: Viewer) =>
  `${seatName(seat, you)} ${seat === you.seat ? 'do' : 'does'} not`;

export const pointsText = (points: number) => `${String(points)} ${points === 1 ? 'point' : 'points'}`;

export function eventText(event: GameEvent, you: Viewer): string {
  switch (event.type) {
    case 'bid':
      return `${says(event.seat, you, 'bid')} ${String(event.bid)}.`;
    case 'passed':
      return `${says(event.seat, you, 'pass')}.`;
    case 'auction-won':
      return `${says(event.seat, you, 'win')} the auction at ${String(event.bid)}.`;
    case 'trump-chosen':
      return `${says(event.seat, you, 'choose')} trump in secret.`;
    case 'doubled':
      return `${says(event.seat, you, 'double')}. This deal counts 2 points.`;
    case 'redoubled':
      return `${says(event.seat, you, 'redouble')}. This deal counts 4 points.`;
    case 'double-declined':
      return `${doesNot(event.seat, you)} double.`;
    case 'redouble-declined':
      return `${doesNot(event.seat, you)} redouble.`;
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
export function spokenText(event: GameEvent, you: Viewer): string {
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
export const askingText = (seat: Seat, you: Viewer): string => `${says(seat, you, 'ask')} for trump…`;

/** What the coin shows. The bidder chose it earlier, so it does not say that chance did. */
export const revealText = (trump: Trump): string =>
  trump === 'joker' ? 'Joker: no suit is trump' : `Trump is ${SUIT_NAMES[trump]}`;

/** Explains how a finished deal was scored. */
export function resultText(settings: Settings, stage: FinishedView, you: Viewer): string {
  if (stage.outcome === 'cancelled') {
    return 'Nobody asked for trump, so the score does not change. The same player deals again.';
  }
  const { bid, bidder, gamePoints, pairDeclaredBy, points, stakes, target } = stage;
  const [team, others] = teamsFrom(bidder);
  const change =
    stakes > 1
      ? `. The deal was ${stakes === 2 ? 'doubled' : 'redoubled'}, so they ${gamePoints > 0 ? 'gain' : 'lose'} ${String(stakes)} game points.`
      : {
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

const PHRASE_TEXTS: Readonly<Record<Phrase, string>> = {
  'good-luck': 'Good luck!',
  'well-played': 'Well played!',
  'thank-you': 'Thank you!',
  sorry: 'Sorry!',
  'one-moment': 'One moment, please',
  'good-game': 'Good game!',
};

export const phraseText = (phrase: Phrase) => PHRASE_TEXTS[phrase];

/** What is shown at a seat for a moment. */
export const saidText = ({ phrase }: Said): string => {
  if (phrase === 'joined-talk') return 'Joined the talk';
  return phrase === 'left-talk' ? 'Left the talk' : phraseText(phrase);
};

/** The same with the name, for where the seat cannot be seen. */
export function saidInWords(said: Said, you: Viewer): string {
  const name = seatName(said.seat, you);
  if (said.phrase === 'joined-talk') return `${name} has joined the conversation.`;
  if (said.phrase === 'left-talk') return `${name} has left the conversation.`;
  return `${name}: ${phraseText(said.phrase)}`;
}
