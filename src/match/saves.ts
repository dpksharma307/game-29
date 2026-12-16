import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';
import { recordFromText, recordToText, settingsFrom, type MatchRecord } from './record';

const MATCH = '29.match';
const SETTINGS = '29.settings';

/** The part of `localStorage` that saving needs. Any of it may throw. */
export type TextStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The saved match and the settings used last. A browser may refuse to store
 * anything, so nothing here throws. `working` tells whether saving succeeds.
 */
export class Saves {
  readonly #openStore: () => TextStore;
  #working: boolean;

  /** Even reading `window.localStorage` can throw, so it is passed as a function. */
  constructor(openStore: () => TextStore = () => localStorage) {
    this.#openStore = openStore;
    this.#working = this.#write('29.test', 'test');
    this.#remove('29.test');
  }

  get working(): boolean {
    return this.#working;
  }

  saveMatch(record: MatchRecord): void {
    this.#working = this.#write(MATCH, recordToText(record));
  }

  /** The saved match, null if there is none, or 'damaged' if it cannot be read. */
  loadMatch(): MatchRecord | 'damaged' | null {
    const text = this.#read(MATCH);
    if (text === null) return null;
    try {
      return recordFromText(text);
    } catch {
      return 'damaged';
    }
  }

  clearMatch(): void {
    this.#remove(MATCH);
  }

  saveSettings(settings: Settings): void {
    this.#write(SETTINGS, JSON.stringify(settings));
  }

  /** The settings used last, or the defaults. */
  loadSettings(): Settings {
    try {
      return settingsFrom(JSON.parse(this.#read(SETTINGS) ?? ''));
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  #read(key: string): string | null {
    try {
      return this.#openStore().getItem(key);
    } catch {
      return null;
    }
  }

  #write(key: string, text: string): boolean {
    try {
      this.#openStore().setItem(key, text);
      return true;
    } catch {
      return false;
    }
  }

  #remove(key: string): void {
    try {
      this.#openStore().removeItem(key);
    } catch {
      // Nothing was stored, so there is nothing to remove.
    }
  }
}
