import { DECK } from '../../src/engine/cards';
import { maximumBid } from '../../src/engine/settings';
import type { Deal, MatchState } from '../../src/engine/state';
import { pointsTaken } from '../../src/engine/tricks';

/** INV-1: throws unless the deal holds each of the 32 cards exactly once. */
export function checkAllCardsPresent(deal: Deal): void {
  const { stage } = deal;
  const played =
    stage.name === 'playing' || stage.name === 'finished'
      ? [
          ...stage.tricks.flatMap((trick) => trick.cards),
          ...(stage.name === 'playing' ? stage.trick : []),
        ].map(({ card }) => card)
      : [];
  const cards = [...Object.values(deal.hands).flat(), ...deal.undealt, ...played];
  const missing = DECK.filter((card) => !cards.includes(card));
  const repeated = cards.filter((card, index) => cards.indexOf(card) !== index);
  if (missing.length > 0 || repeated.length > 0 || cards.length !== DECK.length) {
    throw new Error(
      `INV-1 broken. Missing: ${missing.join(' ') || 'none'}. Repeated: ${repeated.join(' ') || 'none'}.`,
    );
  }
}

/** INV-4: throws if the target is outside the minimum and maximum bid. */
export function checkTarget({ deal, settings }: MatchState): void {
  if (deal?.stage.name !== 'playing' && deal?.stage.name !== 'finished') return;
  const { target } = deal.stage;
  if (target < settings.minimumBid || target > maximumBid(settings)) {
    throw new Error(`INV-4 broken. The target is ${String(target)}.`);
  }
}

/** INV-2: throws unless a finished deal shared out 28 points, or 29 with the last-trick point. */
export function checkPointsTotal({ deal, settings }: MatchState): void {
  if (deal?.stage.name !== 'finished') return;
  const points = pointsTaken(deal.stage.tricks, settings);
  const total = points['south-north'] + points['east-west'];
  if (total !== (settings.lastTrickPoint ? 29 : 28)) {
    throw new Error(`INV-2 broken. The points total ${String(total)}.`);
  }
}
