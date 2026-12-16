import type { Suit } from './cards';
import type { Seat } from './seats';

export type Action =
  | { readonly type: 'bid'; readonly bid: number }
  | { readonly type: 'pass' }
  | { readonly type: 'choose-trump'; readonly suit: Suit };

/** What happened. Every player sees events, so they must hold only what everyone may know. */
export type GameEvent =
  | { readonly type: 'bid'; readonly seat: Seat; readonly bid: number }
  | { readonly type: 'passed'; readonly seat: Seat }
  | { readonly type: 'auction-won'; readonly seat: Seat; readonly bid: number }
  | { readonly type: 'trump-chosen'; readonly seat: Seat }
  | { readonly type: 'cards-dealt' };

/** Why an action is illegal. The IDs are those of the messages in specs/rules.md. */
export type Refusal =
  | { readonly id: 'MSG-5'; readonly lowestBid: number }
  | { readonly id: 'MSG-6'; readonly highestBid: number };
