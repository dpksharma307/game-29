import type { Action } from '../engine/actions';
import type { Bot } from './bot';

/**
 * Plays random legal actions. It mostly passes or bids low: with evenly random
 * bids almost every bid would be near the maximum, and fail.
 *
 * `below(n)` must return a random whole number from 0 up to, but not including, n.
 */
export function randomBot(below: (limit: number) => number): Bot {
  const pick = (actions: readonly Action[]): Action => {
    const action = actions[below(actions.length)];
    if (!action) throw new Error('A bot was asked to act without a legal action.');
    return action;
  };
  return (_view, actions) => {
    const pass = actions.find((action) => action.type === 'pass');
    if (!pass) return pick(actions);
    const roll = below(20);
    if (roll < 12) return pass;
    if (roll < 19) return actions.find((action) => action.type === 'bid') ?? pass;
    return pick(actions);
  };
}
