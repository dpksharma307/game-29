import type { Card } from './cards';
import { SEATS, teamOf, type Seat } from './seats';
import { maximumBid, type Settings } from './settings';
import type { Deal, Playing } from './state';

const PAIR_VALUE = 4;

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
