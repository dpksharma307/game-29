import type { Action } from '../engine/actions';
import { DECK, pointsOf } from '../engine/cards';
import type { PlayingView, SeatView } from '../engine/view';
import { bestTrump } from './bidding';
import type { Bot } from './bot';
import { shouldDouble, shouldRedouble } from './doubling';
import { knowledgeFrom, PARTNER, winning } from './knowledge';
import { bestCard, valueOfAsking } from './play';

/** How many more points than needed a hand must promise to outbid the partner. */
const OVER_PARTNER = 2;

/** Plays by hand-written strategy, using only what its seat may know. */
export const strategicBot: Bot = (view, actions) => {
  const { deal } = view;
  const [first] = actions;
  if (!deal || !first) throw new Error('A bot was asked to act without a legal action.');
  const choice = chooseFor(view, actions);
  return choice ?? first;
};

function chooseFor(view: SeatView, actions: readonly Action[]): Action | undefined {
  const { deal, seat } = view;
  if (!deal) return undefined;
  const { stage, hand } = deal;
  switch (stage.name) {
    case 'auction': {
      const bid = actions.find((action) => action.type === 'bid');
      const pass = actions.find((action) => action.type === 'pass');
      const margin = stage.highest?.seat === PARTNER[seat] ? OVER_PARTNER : 0;
      return bid && bestTrump(hand).points >= bid.bid + margin ? bid : pass;
    }
    case 'choosing-trump': {
      const { trump } = bestTrump(hand);
      return actions.find((action) => action.type === 'choose-trump' && action.trump === trump);
    }
    case 'doubling': {
      const raises = stage.stakes === 1 ? shouldDouble(hand, stage) : shouldRedouble(hand, stage);
      return actions.find((action) => (action.type === 'decline-double') !== raises);
    }
    case 'playing': {
      if (stage.pairOffered) {
        const answer = pairMatters(view, stage) ? 'declare-pair' : 'decline-pair';
        return actions.find((action) => action.type === answer);
      }
      const known = knowledgeFrom(seat, deal, stage);
      const cards = actions.flatMap((action) => (action.type === 'play' ? [action.card] : []));
      const best = bestCard(known, cards);
      const ask = actions.find((action) => action.type === 'ask-for-trump');
      const partnerWins = winning(stage.trick)?.seat === PARTNER[seat];
      if (ask && !partnerWins && valueOfAsking(known) > best.value + askingMargin(stage)) return ask;
      return { type: 'play', card: best.card };
    }
    case 'finished':
      return undefined;
  }
}

/**
 * Late in a deal a bot asks more readily, because a deal in which nobody asks
 * does not count. It does so whether its team is winning or losing.
 */
const askingMargin = (stage: PlayingView) => (stage.tricks.length >= 5 ? -1 : 0.1);

/** Whether declaring would change the target (PAIR-4, PAIR-5). */
function pairMatters({ seat, settings }: SeatView, stage: PlayingView): boolean {
  if (stage.bidder === seat || stage.bidder === PARTNER[seat]) {
    return stage.target > settings.minimumBid;
  }
  const deckPoints = DECK.reduce((total, card) => total + pointsOf(card), 0);
  return stage.target < deckPoints + (settings.lastTrickPoint ? 1 : 0);
}
