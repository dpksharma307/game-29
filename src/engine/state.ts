import type { Card, Trump } from './cards';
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

/** The game points that a deal is worth: more once it is doubled or redoubled (DOUBLE-4). */
export type Stakes = 1 | 2 | 4;

/** Trump is chosen, and the last four cards are still to be dealt (DOUBLE-1). */
export interface Doubling {
  readonly name: 'doubling';
  readonly bidder: Seat;
  readonly bid: number;
  readonly trump: Trump;
  /** At 1 the defenders are asked, and at 2 the bidding team. */
  readonly stakes: 1 | 2;
  readonly turn: Seat;
}

export interface PlayedCard {
  readonly seat: Seat;
  readonly card: Card;
  /** Whether it was a trump, and trump was already revealed, when it was played (TRICK-1). */
  readonly trumpPower: boolean;
}

export interface Trick {
  readonly cards: readonly PlayedCard[];
  readonly winner: Seat;
}

/** What is known about a deal once play has started. */
interface Contract {
  readonly bidder: Seat;
  readonly bid: number;
  readonly stakes: Stakes;
  /** The points the bidding team needs. It starts as the bid, and a pair can change it. */
  readonly target: number;
  readonly trump: Trump;
  readonly trumpRevealed: boolean;
  readonly pairDeclaredBy: Seat | null;
  readonly tricks: readonly Trick[];
}

export interface Playing extends Contract {
  readonly name: 'playing';
  readonly turn: Seat;
  /** The player whose turn it is has just asked for trump (REVEAL-3). */
  readonly mustPlayTrump: boolean;
  /** A player who must first declare or decline a pair. Secret: only they may know (PAIR-7). */
  readonly pairOfferedTo: Seat | null;
  /** The cards of the current trick, in the order played. */
  readonly trick: readonly PlayedCard[];
}

export type Outcome = 'made' | 'failed' | 'cancelled';

export interface Finished extends Contract {
  readonly name: 'finished';
  readonly outcome: Outcome;
  /** What the bidding team gained or lost. 0 if the deal was cancelled. */
  readonly gamePoints: number;
}

export interface Deal {
  readonly hands: Readonly<Record<Seat, readonly Card[]>>;
  /** The cards still to be dealt, in order. */
  readonly undealt: readonly Card[];
  readonly stage: Auction | ChoosingTrump | Doubling | Playing | Finished;
}

/** Everything about a match, including hidden cards. Never give it to a bot or the interface. */
export interface MatchState {
  readonly settings: Settings;
  readonly dealer: Seat;
  readonly gamePoints: Readonly<Record<Team, number>>;
  /** Null before the first deal. */
  readonly deal: Deal | null;
}
