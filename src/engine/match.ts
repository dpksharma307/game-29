import type { Action, GameEvent, Refusal } from './actions';
import { legalAuctionActions, openAuction, pass, placeBid } from './auction';
import { DECK, SUITS, type Card } from './cards';
import { nextSeat, type Direction, type Seat } from './seats';
import type { Settings } from './settings';
import type { Deal, MatchState } from './state';

export type ActionResult =
  | { readonly ok: true; readonly state: MatchState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly refusal: Refusal };

export function newMatch(settings: Settings, firstDealer: Seat): MatchState {
  return {
    settings: { ...settings },
    dealer: firstDealer,
    gamePoints: { 'south-north': 0, 'east-west': 0 },
    deal: null,
  };
}

/** Deals the first four cards each from a shuffled deck (DEAL-4) and opens the auction. */
export function startDeal(state: MatchState, deck: readonly Card[]): MatchState {
  if (deck.length !== DECK.length || !DECK.every((card) => deck.includes(card))) {
    throw new Error('A deal needs a deck of exactly the 32 different cards.');
  }
  const { dealer, settings } = state;
  const cards = dealPackets(
    { hands: { south: [], east: [], north: [], west: [] }, undealt: deck },
    dealer,
    settings.direction,
  );
  return { ...state, deal: { ...cards, stage: openAuction(dealer, settings) } };
}

/** Everything the seat may do now. Empty when it is not their turn. */
export function legalActions(state: MatchState, seat: Seat): Action[] {
  const stage = state.deal?.stage;
  switch (stage?.name) {
    case 'auction':
      return seat === stage.turn ? legalAuctionActions(stage, state.settings) : [];
    case 'choosing-trump':
      // Any suit, held or not (TRUMP-1).
      return seat === stage.bidder ? SUITS.map((suit) => ({ type: 'choose-trump', suit })) : [];
    case 'playing': // Play comes in roadmap phase 4.
    case undefined:
      return [];
  }
}

/**
 * Carries out an action, or refuses it with the message a player should see.
 * Throws if the action does not fit the stage or the turn, because only a
 * mistake in the program can cause that.
 */
export function applyAction(state: MatchState, seat: Seat, action: Action): ActionResult {
  const { deal, dealer, settings } = state;
  if (!deal) throw new Error(`${seat} cannot ${action.type}: there is no deal.`);
  const { stage } = deal;

  if (stage.name === 'auction' && seat === stage.turn && action.type !== 'choose-trump') {
    const step =
      action.type === 'bid'
        ? placeBid(stage, action.bid, settings)
        : pass(stage, dealer, settings);
    if ('refusal' in step) return { ok: false, refusal: step.refusal };
    return {
      ok: true,
      state: { ...state, deal: { ...deal, stage: step.stage } },
      events: step.events,
    };
  }

  if (
    stage.name === 'choosing-trump' &&
    seat === stage.bidder &&
    action.type === 'choose-trump'
  ) {
    const { bidder, bid } = stage;
    return {
      ok: true,
      state: {
        ...state,
        deal: {
          ...dealPackets(deal, dealer, settings.direction),
          stage: { name: 'playing', bidder, bid, trump: action.suit },
        },
      },
      // The suit stays secret, so the event does not name it (TRUMP-3).
      events: [{ type: 'trump-chosen', seat }, { type: 'cards-dealt' }],
    };
  }

  throw new Error(`${seat} cannot ${action.type} now (stage: ${stage.name}).`);
}

type Cards = Pick<Deal, 'hands' | 'undealt'>;

const PACKET = 4;

/** Deals four cards to each player, starting next to the dealer (DEAL-4). */
function dealPackets(cards: Cards, dealer: Seat, direction: Direction): Cards {
  const hands = { ...cards.hands };
  let undealt = cards.undealt;
  let seat = dealer;
  do {
    seat = nextSeat(seat, direction);
    hands[seat] = [...hands[seat], ...undealt.slice(0, PACKET)];
    undealt = undealt.slice(PACKET);
  } while (seat !== dealer);
  return { hands, undealt };
}
