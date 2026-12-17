import { applyAction, newMatch, startDeal } from '../../src/engine/match';
import type { Seat } from '../../src/engine/seats';
import type { MatchState } from '../../src/engine/state';
import type { MatchRecord } from '../../src/match/record';

/** Follows a match by its saves, to know the full state that no screen may show. */
export class Follower {
  #state: MatchState | undefined;
  readonly actors = new Set<Seat>();
  #done = 0;

  get state(): MatchState {
    if (!this.#state) throw new Error('Nothing was saved');
    return this.#state;
  }

  follow = ({ settings, firstDealer, steps }: MatchRecord): void => {
    let state = this.#state ?? newMatch(settings, firstDealer);
    for (const step of steps.slice(this.#done)) {
      if ('deck' in step) {
        state = startDeal(state, step.deck);
      } else {
        const result = applyAction(state, step.seat, step.action);
        if (!result.ok) throw new Error('An illegal action was saved');
        state = result.state;
        this.actors.add(step.seat);
      }
    }
    this.#state = state;
    this.#done = steps.length;
  };
}
