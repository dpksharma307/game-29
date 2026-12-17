import type { Action } from '../engine/actions';
import type { SeatView } from '../engine/view';
import { teamsFrom } from './seats';
import { seatName, teamName, type Viewer } from './text';

/** Tells the player what to do now, or null while others play. */
export function promptFor({ deal }: SeatView, actions: readonly Action[], you: Viewer): string | null {
  if (actions.length === 0 || !deal) return null;
  const { stage } = deal;
  switch (stage.name) {
    case 'auction':
      return 'Your turn: bid, or pass.';
    case 'choosing-trump':
      return `You won the auction at ${String(stage.bid)}. Choose trump, or Joker for no trump. Only you will know.`;
    case 'doubling': {
      const { bid, bidder, stakes } = stage;
      // The one who doubled is named in the line above.
      return stakes === 1
        ? `${seatName(bidder, you)} bid ${String(bid)}. Double? Then ${teamName(teamsFrom(bidder)[0], you)} win or lose 2 points.`
        : `The bid of ${String(bid)} is doubled. Redouble? Then you win or lose 4 points instead of 2.`;
    }
    case 'playing':
      if (stage.pairOffered) return `You hold the K and Q of trump (${stage.trump ?? ''}).`;
      if (stage.mustPlayTrump && stage.trump === 'joker') return 'It is Joker: no suit is trump. Play any card.';
      if (stage.mustPlayTrump) return `Trump is ${stage.trump ?? ''}. Now play a card.`;
      if (stage.trick.length === 0) return 'Your turn: lead any card.';
      if (actions.some((action) => action.type === 'ask-for-trump')) {
        return 'You cannot follow suit: play any card, or ask for trump first.';
      }
      return 'Your turn: play a card.';
    case 'finished':
      return null;
  }
}
