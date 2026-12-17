import type { Card } from './cards';
import { SEATS, teamOf, type Seat } from './seats';
import { maximumBid, type Settings } from './settings';
import type { Deal, Playing } from './state';
import { TRICKS_PER_DEAL } from './tricks';
import type { PlayingView } from './view';

const PAIR_VALUE = 4;

/** A contract as a view shows it, with trump only if the viewer may know it. */
type PublicContract = Pick<PlayingView, 'trump' | 'trumpRevealed' | 'pairDeclaredBy' | 'tricks'>;

/** Who may declare a pair right after this trick was won, if anyone (PAIR-1, PAIR-2). */
export function pairHolder(
  stage: Pick<Playing, 'trump' | 'trumpRevealed' | 'pairDeclaredBy'>,
  hands: Deal['hands'],
  trickWinner: Seat,
): Seat | null {
  if (!stage.trumpRevealed || stage.pairDeclaredBy) return null;
  if (stage.trump === 'joker') return null; // PAIR-8
  const pair: Card[] = [`K${stage.trump}`, `Q${stage.trump}`];
  const holder = SEATS.find((seat) => pair.every((card) => hands[seat].includes(card)));
  return holder && teamOf(holder) === teamOf(trickWinner) ? holder : null;
}

/** The target after a pair is declared (PAIR-4, PAIR-5). */
export function targetAfterPair(stage: Playing, declarer: Seat, settings: Settings): number {
  return teamOf(declarer) === teamOf(stage.bidder)
    ? Math.max(stage.target - PAIR_VALUE, settings.minimumBid)
    : Math.min(stage.target + PAIR_VALUE, maximumBid(settings));
}

/**
 * Whether a pair could still be declared after the last trick, going only by
 * what everyone has seen (PAIR-9). It is true whenever there is a holder, and it
 * must never depend on who holds what.
 */
export function pairMayExist({
  trump,
  trumpRevealed,
  pairDeclaredBy,
  tricks,
}: PublicContract): boolean {
  if (!trumpRevealed || pairDeclaredBy || trump === null || trump === 'joker') return false;
  if (tricks.length > TRICKS_PER_DEAL - 2) return false; // Two cards must still be in hand.
  const played = tricks.flatMap((trick) => trick.cards.map(({ card }) => card));
  return !played.includes(`K${trump}`) && !played.includes(`Q${trump}`);
}
