import type { Action, GameEvent, Refusal } from './actions';
import { suitOf, type Card, type Trump } from './cards';
import { nextSeat } from './seats';
import type { Settings } from './settings';
import type { PlayedCard, Playing, Trick } from './state';
import { trickPoints, trickWinner } from './tricks';

type Hand = readonly Card[];

const holds = (hand: Hand, suit: Trump) => hand.some((card) => suitOf(card) === suit);

/** Why this card may not be played now, or null if it may. */
function refuseCard(stage: Playing, hand: Hand, card: Card): Refusal | null {
  const [led] = stage.trick;
  if (!led) return null; // PLAY-2
  const suitLed = suitOf(led.card);
  if (holds(hand, suitLed)) {
    return suitOf(card) === suitLed ? null : { id: 'MSG-1', suitLed }; // PLAY-3
  }
  const { mustPlayTrump, trump } = stage;
  // With Joker nobody holds a trump, so any card will do (TRUMP-6).
  if (mustPlayTrump && trump !== 'joker' && holds(hand, trump) && suitOf(card) !== trump) {
    return { id: 'MSG-2', trump }; // REVEAL-3
  }
  return null; // PLAY-4
}

/** Why the player may not ask for trump now, or null if they are void (REVEAL-1). */
function refuseAsking(stage: Playing, hand: Hand): Refusal | null {
  const [led] = stage.trick;
  if (!led) return { id: 'MSG-4' };
  return holds(hand, suitOf(led.card)) ? { id: 'MSG-3' } : null;
}

/** What the player whose turn it is may do. */
export function legalPlayActions(stage: Playing, hand: Hand): Action[] {
  const actions: Action[] = hand
    .filter((card) => !refuseCard(stage, hand, card))
    .map((card) => ({ type: 'play', card }));
  if (hand.length > 0 && !stage.trumpRevealed && !refuseAsking(stage, hand)) {
    actions.unshift({ type: 'ask-for-trump' });
  }
  return actions;
}

interface PlayStep {
  readonly stage: Playing;
  readonly events: readonly GameEvent[];
}

type Refused = { readonly refusal: Refusal };

/** The player whose turn it is asks for trump (REVEAL-2). They still have to play a card. */
export function askForTrump(stage: Playing, hand: Hand): PlayStep | Refused {
  const refusal = refuseAsking(stage, hand);
  if (refusal) return { refusal };
  if (stage.trumpRevealed) throw new Error('Trump has already been revealed.');
  return {
    stage: { ...stage, trumpRevealed: true, mustPlayTrump: true },
    events: [{ type: 'trump-revealed', seat: stage.turn, trump: stage.trump }],
  };
}

/** The player whose turn it is plays a card from their hand. */
export function playCard(
  stage: Playing,
  hand: Hand,
  card: Card,
  settings: Settings,
): PlayStep | Refused {
  const seat = stage.turn;
  if (!hand.includes(card)) throw new Error(`${seat} does not hold ${card}.`);
  const refusal = refuseCard(stage, hand, card);
  if (refusal) return { refusal };

  const played: PlayedCard = {
    seat,
    card,
    trumpPower: stage.trumpRevealed && suitOf(card) === stage.trump, // TRICK-1
  };
  const cards = [...stage.trick, played];
  const event: GameEvent = { type: 'card-played', seat, card };
  const next = { ...stage, mustPlayTrump: false };
  if (cards.length < 4) {
    return {
      stage: { ...next, trick: cards, turn: nextSeat(seat, settings.direction) },
      events: [event],
    };
  }

  const trick: Trick = { cards, winner: trickWinner(cards) };
  const points = trickPoints(trick, stage.tricks.length, settings);
  return {
    // The winner leads the next trick (PLAY-1).
    stage: { ...next, trick: [], tricks: [...stage.tricks, trick], turn: trick.winner },
    events: [event, { type: 'trick-won', seat: trick.winner, points }],
  };
}
