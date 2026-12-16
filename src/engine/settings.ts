import type { Direction } from './seats';

export interface Settings {
  /** SET-1 */
  readonly minimumBid: 15 | 16;
  /** SET-2 */
  readonly direction: Direction;
  /** SET-3 */
  readonly lastTrickPoint: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  minimumBid: 16,
  direction: 'counter-clockwise',
  lastTrickPoint: false,
};

/** SET-4 */
export const maximumBid = (settings: Settings) => (settings.lastTrickPoint ? 29 : 28);
