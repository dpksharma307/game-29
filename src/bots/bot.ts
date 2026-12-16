import type { Action } from '../engine/actions';
import type { SeatView } from '../engine/view';

/** Chooses one of the legal actions, knowing only what its seat may know. */
export type Bot = (view: SeatView, actions: readonly Action[]) => Action;
