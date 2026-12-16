import type { Card, Suit } from './cards';
import type { Seat, Team } from './seats';

export type Action =
  | { readonly type: 'bid'; readonly bid: number }
  | { readonly type: 'pass' }
  | { readonly type: 'choose-trump'; readonly suit: Suit }
  | { readonly type: 'ask-for-trump' }
  | { readonly type: 'play'; readonly card: Card }
  | { readonly type: 'declare-pair' }
  | { readonly type: 'decline-pair' };

/** What happened. Every player sees events, so they must hold only what everyone may know. */
export type GameEvent =
  | { readonly type: 'bid'; readonly seat: Seat; readonly bid: number }
  | { readonly type: 'passed'; readonly seat: Seat }
  | { readonly type: 'auction-won'; readonly seat: Seat; readonly bid: number }
  | { readonly type: 'trump-chosen'; readonly seat: Seat }
  | { readonly type: 'cards-dealt' }
  | { readonly type: 'trump-revealed'; readonly seat: Seat; readonly suit: Suit }
  | { readonly type: 'card-played'; readonly seat: Seat; readonly card: Card }
  | { readonly type: 'trick-won'; readonly seat: Seat; readonly points: number }
  | { readonly type: 'pair-declared'; readonly seat: Seat; readonly target: number }
  | { readonly type: 'deal-cancelled' }
  | {
      readonly type: 'deal-scored';
      readonly team: Team;
      readonly made: boolean;
      readonly points: number;
      readonly target: number;
    }
  | { readonly type: 'match-won'; readonly team: Team };

/** Why an action is illegal. The IDs are those of the messages in specs/rules.md. */
export type Refusal =
  | { readonly id: 'MSG-1'; readonly suitLed: Suit }
  | { readonly id: 'MSG-2'; readonly trump: Suit }
  | { readonly id: 'MSG-3' }
  | { readonly id: 'MSG-4' }
  | { readonly id: 'MSG-5'; readonly lowestBid: number }
  | { readonly id: 'MSG-6'; readonly highestBid: number };
