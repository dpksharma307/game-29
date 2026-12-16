import type { Refusal } from '../engine/actions';

/** The wording of each message in specs/rules.md. */
export function messageText(refusal: Refusal): string {
  switch (refusal.id) {
    case 'MSG-5':
      return `Your bid must be at least ${String(refusal.lowestBid)}.`;
    case 'MSG-6':
      return `The highest possible bid is ${String(refusal.highestBid)}.`;
  }
}
