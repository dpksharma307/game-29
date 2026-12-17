import type { Action, GameEvent, Refusal } from './actions';
import { legalAuctionActions, openAuction, pass, placeBid } from './auction';
import { DECK, pointsOf, TRUMPS, type Card, type Trump } from './cards';
import { decline, legalDoublingActions, openDoubling, raise } from './doubling';
import { pairHolder, targetAfterPair } from './pair';
import { askForTrump, legalPlayActions, playCard } from './play';
import { finishDeal, matchWinner } from './scoring';
import { nextSeat, type Direction, type Seat } from './seats';
import type { Settings } from './settings';
import type { ChoosingTrump, Deal, Doubling, MatchState, Playing, Stakes } from './state';
import { TRICKS_PER_DEAL } from './tricks';

export type ActionResult =
  | { readonly ok: true; readonly state: MatchState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly refusal: Refusal };

export function newMatch(settings: Settings, firstDealer: Seat): MatchState {
  return {
    settings: { ...settings },
    dealer: firstDealer,
    gamePoints: { 'south-north': 0, 'east-west': 0 }, // MATCH-1
    deal: null,
  };
}

/** Deals the first four cards each from a shuffled deck (DEAL-4) and opens the auction. */
export function startDeal(state: MatchState, deck: readonly Card[]): MatchState {
  if (deck.length !== DECK.length || !DECK.every((card) => deck.includes(card))) {
    throw new Error('A deal needs a deck of exactly the 32 different cards.');
  }
  if (matchWinner(state)) throw new Error('The match is over.');
  const { settings } = state;
  const dealer = nextDealer(state);
  const cards = dealPackets(
    { hands: { south: [], east: [], north: [], west: [] }, undealt: deck },
    dealer,
    settings.direction,
  );
  return { ...state, dealer, deal: { ...cards, stage: openAuction(dealer, settings) } };
}

/** DEAL-6: whether the player who gets the first four cards of this deck has any points. */
export function isDealable(deck: readonly Card[]): boolean {
  return deck.slice(0, PACKET).some((card) => pointsOf(card) > 0);
}

/** DEAL-2 */
function nextDealer({ deal, dealer, settings }: MatchState): Seat {
  if (!deal) return dealer;
  if (deal.stage.name !== 'finished') throw new Error('The current deal is not finished.');
  return deal.stage.outcome === 'cancelled' ? dealer : nextSeat(dealer, settings.direction);
}

/** Everything the seat may do now. Empty when it is not their turn. */
export function legalActions(state: MatchState, seat: Seat): Action[] {
  if (!state.deal) return [];
  const { hands, stage } = state.deal;
  switch (stage.name) {
    case 'auction':
      return seat === stage.turn ? legalAuctionActions(stage, state.settings) : [];
    case 'choosing-trump':
      // Any suit, held or not, or Joker (TRUMP-1).
      return seat === stage.bidder ? TRUMPS.map((trump) => ({ type: 'choose-trump', trump })) : [];
    case 'doubling':
      return seat === stage.turn ? legalDoublingActions(stage) : [];
    case 'playing':
      if (stage.pairOfferedTo) {
        return seat === stage.pairOfferedTo
          ? [{ type: 'declare-pair' }, { type: 'decline-pair' }]
          : [];
      }
      return seat === stage.turn ? legalPlayActions(stage, hands[seat]) : [];
    case 'finished':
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

  if (stage.name === 'auction' && seat === stage.turn) {
    if (action.type === 'bid') return toResult(state, deal, placeBid(stage, action.bid, settings));
    if (action.type === 'pass') return toResult(state, deal, pass(stage, dealer, settings));
  }

  if (stage.name === 'choosing-trump' && seat === stage.bidder && action.type === 'choose-trump') {
    return chooseTrump(state, deal, stage, action.trump);
  }

  if (stage.name === 'doubling' && seat === stage.turn) {
    // "redouble" is not an answer to the defenders' question, nor "double" to the bidders'.
    if (action.type === (stage.stakes === 1 ? 'double' : 'redouble')) {
      return afterAnswer(state, deal, stage, raise(stage));
    }
    if (action.type === 'decline-double') {
      return afterAnswer(state, deal, stage, decline(stage, settings));
    }
  }

  if (stage.name === 'playing' && stage.pairOfferedTo) {
    if (seat === stage.pairOfferedTo) {
      const answered = { ...stage, pairOfferedTo: null };
      if (action.type === 'declare-pair') {
        const target = targetAfterPair(stage, seat, settings);
        return toResult(state, deal, {
          stage: { ...answered, target, pairDeclaredBy: seat },
          events: [{ type: 'pair-declared', seat, target }],
        });
      }
      if (action.type === 'decline-pair') {
        // No event: the others must not learn that there was a pair (PAIR-7).
        return toResult(state, deal, { stage: answered, events: [] });
      }
    }
  } else if (stage.name === 'playing' && seat === stage.turn) {
    if (action.type === 'ask-for-trump') {
      return toResult(state, deal, askForTrump(stage, deal.hands[seat]));
    }
    if (action.type === 'play') return play(state, deal, stage, action.card);
  }

  throw new Error(`${seat} cannot ${action.type} now (stage: ${stage.name}).`);
}

type Step =
  | { readonly stage: Deal['stage']; readonly events: readonly GameEvent[] }
  | { readonly refusal: Refusal };

function toResult(state: MatchState, deal: Deal, step: Step): ActionResult {
  if ('refusal' in step) return { ok: false, refusal: step.refusal };
  return {
    ok: true,
    state: { ...state, deal: { ...deal, stage: step.stage } },
    events: step.events,
  };
}

/** Sets trump. With doubling on, the defenders are asked before anyone gets more cards (SET-7). */
function chooseTrump(
  state: MatchState,
  deal: Deal,
  stage: ChoosingTrump,
  trump: Trump,
): ActionResult {
  // The choice stays secret, so the event does not name it (TRUMP-3).
  const chosen: GameEvent = { type: 'trump-chosen', seat: stage.bidder };
  if (state.settings.doubling) {
    return toResult(state, deal, {
      stage: openDoubling(stage, trump, state.settings),
      events: [chosen],
    });
  }
  return startPlay(state, deal, { ...stage, trump }, 1, [chosen]);
}

function afterAnswer(
  state: MatchState,
  deal: Deal,
  stage: Doubling,
  { next, event }: ReturnType<typeof raise>,
): ActionResult {
  return 'name' in next
    ? toResult(state, deal, { stage: next, events: [event] })
    : startPlay(state, deal, stage, next.stakes, [event]);
}

/** Deals the second four cards (DEAL-4) and opens play. */
function startPlay(
  state: MatchState,
  deal: Deal,
  { bidder, bid, trump }: Pick<Playing, 'bidder' | 'bid' | 'trump'>,
  stakes: Stakes,
  events: readonly GameEvent[],
): ActionResult {
  const { dealer, settings } = state;
  const stage: Playing = {
    name: 'playing',
    bidder,
    bid,
    stakes,
    target: bid,
    trump,
    trumpRevealed: false,
    pairDeclaredBy: null,
    turn: nextSeat(dealer, settings.direction), // PLAY-1
    mustPlayTrump: false,
    pairOfferedTo: null,
    trick: [],
    tricks: [],
  };
  return {
    ok: true,
    state: { ...state, deal: { ...dealPackets(deal, dealer, settings.direction), stage } },
    events: [...events, { type: 'cards-dealt' }],
  };
}

function play(state: MatchState, deal: Deal, stage: Playing, card: Card): ActionResult {
  const seat = stage.turn;
  const step = playCard(stage, deal.hands[seat], card, state.settings);
  if ('refusal' in step) return { ok: false, refusal: step.refusal };

  const hands = { ...deal.hands, [seat]: deal.hands[seat].filter((held) => held !== card) };
  const trickEnded = step.stage.trick.length === 0;
  if (trickEnded && step.stage.tricks.length === TRICKS_PER_DEAL) {
    const end = finishDeal(step.stage, state.gamePoints, state.settings); // SCORE-1
    return {
      ok: true,
      state: { ...state, gamePoints: end.gamePoints, deal: { ...deal, hands, stage: end.stage } },
      events: [...step.events, ...end.events],
    };
  }
  const pairOfferedTo = trickEnded ? pairHolder(step.stage, hands, step.stage.turn) : null;
  return {
    ok: true,
    state: { ...state, deal: { ...deal, hands, stage: { ...step.stage, pairOfferedTo } } },
    events: step.events,
  };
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
