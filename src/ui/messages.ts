import type { Refusal } from '../engine/actions';

/** The wording of each message in specs/rules.md. */
export function messageText(refusal: Refusal): string {
  switch (refusal.id) {
    case 'MSG-1':
      return `You must follow suit: you still have a ${refusal.suitLed}.`;
    case 'MSG-2':
      return `You asked for trump, so you must play a ${refusal.trump}.`;
    case 'MSG-3':
      return 'You can ask for trump only when you cannot follow suit.';
    case 'MSG-4':
      return 'You cannot ask for trump when you are leading the trick.';
    case 'MSG-5':
      return `Your bid must be at least ${String(refusal.lowestBid)}.`;
    case 'MSG-6':
      return `The highest possible bid is ${String(refusal.highestBid)}.`;
  }
}
