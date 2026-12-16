import type { Card, Suit } from './cards';
import type { Seat, Team } from './seats';
import type { Settings } from './settings';

export interface Bid {
  readonly seat: Seat;
  readonly bid: number;
}

export interface Auction {
  readonly name: 'auction';
  readonly turn: Seat;
  /** Players who are out of the auction (BID-3). */
  readonly passed: readonly Seat[];
  readonly highest: Bid | null;
}

export interface ChoosingTrump {
  readonly name: 'choosing-trump';
  readonly bidder: Seat;
  readonly bid: number;
}

export interface Playing {
  readonly name: 'playing';
  readonly bidder: Seat;
  readonly bid: number;
  readonly trump: Suit;
}

export interface Deal {
  readonly hands: Readonly<Record<Seat, readonly Card[]>>;
  /** The cards still to be dealt, in order. */
  readonly undealt: readonly Card[];
  readonly stage: Auction | ChoosingTrump | Playing;
}

/** Everything about a match, including hidden cards. Never give it to a bot or the interface. */
export interface MatchState {
  readonly settings: Settings;
  readonly dealer: Seat;
  readonly gamePoints: Readonly<Record<Team, number>>;
  /** Null before the first deal. */
  readonly deal: Deal | null;
}
