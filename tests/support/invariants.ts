import { DECK } from '../../src/engine/cards';
import type { Deal } from '../../src/engine/state';

/** INV-1: throws unless the deal holds each of the 32 cards exactly once. */
export function checkAllCardsPresent(deal: Deal): void {
  const { stage } = deal;
  const played =
    stage.name === 'playing'
      ? [...stage.tricks.flatMap((trick) => trick.cards), ...stage.trick].map(({ card }) => card)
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
