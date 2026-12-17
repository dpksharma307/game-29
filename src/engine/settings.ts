import type { Direction } from './seats';

export interface Settings {
  /** SET-1 */
  readonly minimumBid: 16 | 17;
  /** SET-2 */
  readonly direction: Direction;
  /** SET-3 */
  readonly lastTrickPoint: boolean;
  /** SET-5: the game points that win the match, or lose it below zero. */
  readonly matchLength: 3 | 6;
  /** SET-7: whether the defenders may double, and the bidding team redouble. */
  readonly doubling: boolean;
  /** SET-6: the seconds for a turn at an online table. The engine itself knows no time. */
  readonly turnTime: 30 | 60;
}

export const DEFAULT_SETTINGS: Settings = {
  minimumBid: 16,
  direction: 'counter-clockwise',
  lastTrickPoint: false,
  matchLength: 6,
  doubling: false,
  turnTime: 30,
};

/** SET-4 */
export const maximumBid = (settings: Settings) => (settings.lastTrickPoint ? 29 : 28);
