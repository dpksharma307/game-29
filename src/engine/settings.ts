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
}

export const DEFAULT_SETTINGS: Settings = {
  minimumBid: 16,
  direction: 'counter-clockwise',
  lastTrickPoint: false,
  matchLength: 6,
};

/** SET-4 */
export const maximumBid = (settings: Settings) => (settings.lastTrickPoint ? 29 : 28);
