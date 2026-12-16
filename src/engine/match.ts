import { DECK, type Card } from './cards';
import { nextSeat, type Direction, type Seat, type Team } from './seats';
import type { Settings } from './settings';

type Hands = Readonly<Record<Seat, readonly Card[]>>;

export interface Deal {
  readonly hands: Hands;
  /** The cards still to be dealt, in order. */
  readonly undealt: readonly Card[];
}

/** Everything about a match, including hidden cards. Never give it to a bot or the interface. */
export interface MatchState {
  readonly settings: Settings;
  readonly dealer: Seat;
  readonly gamePoints: Readonly<Record<Team, number>>;
  /** Null before the first deal. */
  readonly deal: Deal | null;
}

const PACKET = 4;

export function newMatch(settings: Settings, firstDealer: Seat): MatchState {
  return {
    settings: { ...settings },
    dealer: firstDealer,
    gamePoints: { 'south-north': 0, 'east-west': 0 },
    deal: null,
  };
}

/** Starts a deal from a shuffled deck, with the first four cards each (DEAL-4). */
export function startDeal(state: MatchState, deck: readonly Card[]): MatchState {
  if (deck.length !== DECK.length || !DECK.every((card) => deck.includes(card))) {
    throw new Error('A deal needs a deck of exactly the 32 different cards.');
  }
  const empty: Deal = { hands: { south: [], east: [], north: [], west: [] }, undealt: deck };
  return { ...state, deal: dealPackets(empty, state.dealer, state.settings.direction) };
}

/** Gives each player their second four cards (DEAL-4). */
export function dealSecondPart(state: MatchState): MatchState {
  const { deal } = state;
  if (deal?.undealt.length !== DECK.length / 2) {
    throw new Error('The second part of a deal must come once, after the first part.');
  }
  return { ...state, deal: dealPackets(deal, state.dealer, state.settings.direction) };
}

/** Deals four cards to each player, starting next to the dealer. */
function dealPackets(deal: Deal, dealer: Seat, direction: Direction): Deal {
  const hands = { ...deal.hands };
  let undealt = deal.undealt;
  let seat = dealer;
  do {
    seat = nextSeat(seat, direction);
    hands[seat] = [...hands[seat], ...undealt.slice(0, PACKET)];
    undealt = undealt.slice(PACKET);
  } while (seat !== dealer);
  return { hands, undealt };
}
