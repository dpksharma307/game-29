import type { Card, Trump } from './cards';
import { matchWinner } from './scoring';
import type { Seat, Team } from './seats';
import type { Settings } from './settings';
import type {
  Auction,
  ChoosingTrump,
  Deal,
  Finished,
  MatchState,
  Outcome,
  PlayedCard,
  Playing,
  Stakes,
  Trick,
} from './state';
import { pointsTaken } from './tricks';

interface ContractView {
  readonly bidder: Seat;
  readonly bid: number;
  readonly stakes: Stakes;
  readonly target: number;
  /** Null while this seat may not know it (TRUMP-3). */
  readonly trump: Trump | null;
  readonly trumpRevealed: boolean;
  readonly pairDeclaredBy: Seat | null;
  readonly tricks: readonly Trick[];
  readonly points: Readonly<Record<Team, number>>;
}

export interface DoublingView {
  readonly name: 'doubling';
  readonly bidder: Seat;
  readonly bid: number;
  readonly stakes: 1 | 2;
  readonly turn: Seat;
  /** Null for everyone but the bidder (TRUMP-3). */
  readonly trump: Trump | null;
}

export interface PlayingView extends ContractView {
  readonly name: 'playing';
  readonly turn: Seat;
  readonly mustPlayTrump: boolean;
  /** Whether this seat is being offered a pair. Never set for anyone else's offer (PAIR-7). */
  readonly pairOffered: boolean;
  readonly trick: readonly PlayedCard[];
}

export interface FinishedView extends ContractView {
  readonly name: 'finished';
  readonly outcome: Outcome;
  readonly gamePoints: number;
}

export interface DealView {
  readonly hand: readonly Card[];
  readonly handSizes: Readonly<Record<Seat, number>>;
  readonly stage: Auction | ChoosingTrump | DoublingView | PlayingView | FinishedView;
}

/** Everything one seat may know. This is all that bots and the interface ever get. */
export interface SeatView {
  readonly seat: Seat;
  readonly settings: Settings;
  readonly dealer: Seat;
  readonly gamePoints: Readonly<Record<Team, number>>;
  readonly matchWinner: Team | null;
  readonly deal: DealView | null;
}

// Views list every field by name. New state then stays hidden until someone
// decides that it may be seen.

export function viewFor(state: MatchState, seat: Seat): SeatView {
  const { settings, dealer, gamePoints, deal } = state;
  return {
    seat,
    settings,
    dealer,
    gamePoints,
    matchWinner: matchWinner(state),
    deal: deal && {
      hand: deal.hands[seat],
      handSizes: {
        south: deal.hands.south.length,
        east: deal.hands.east.length,
        north: deal.hands.north.length,
        west: deal.hands.west.length,
      },
      stage: stageView(deal.stage, seat, settings),
    },
  };
}

function stageView(stage: Deal['stage'], seat: Seat, settings: Settings): DealView['stage'] {
  switch (stage.name) {
    case 'auction':
      return {
        name: 'auction',
        turn: stage.turn,
        passed: stage.passed,
        highest: stage.highest,
      };
    case 'choosing-trump':
      return { name: 'choosing-trump', bidder: stage.bidder, bid: stage.bid };
    case 'doubling':
      return {
        name: 'doubling',
        bidder: stage.bidder,
        bid: stage.bid,
        stakes: stage.stakes,
        turn: stage.turn,
        trump: stage.bidder === seat ? stage.trump : null,
      };
    case 'playing':
      return {
        name: 'playing',
        ...contractView(stage, seat, settings),
        turn: stage.turn,
        mustPlayTrump: stage.mustPlayTrump,
        pairOffered: stage.pairOfferedTo === seat,
        trick: stage.trick,
      };
    case 'finished':
      return {
        name: 'finished',
        ...contractView(stage, seat, settings),
        outcome: stage.outcome,
        gamePoints: stage.gamePoints,
      };
  }
}

function contractView(
  stage: Playing | Finished,
  seat: Seat,
  settings: Settings,
): ContractView {
  return {
    bidder: stage.bidder,
    bid: stage.bid,
    stakes: stage.stakes,
    target: stage.target,
    trump: stage.trumpRevealed || stage.bidder === seat ? stage.trump : null,
    trumpRevealed: stage.trumpRevealed,
    pairDeclaredBy: stage.pairDeclaredBy,
    tricks: stage.tricks,
    points: pointsTaken(stage.tricks, settings),
  };
}
