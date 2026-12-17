import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';
import { isKey, newKey } from './protocol';
import { objectFrom, recordFromText, recordToText, settingsFrom, type MatchRecord } from './record';

const MATCH = '29.match';
const SETTINGS = '29.settings';
const FRIENDS_SETTINGS = '29.friends.settings';
const NAME = '29.friends.name';
const HIDES_MESSAGES = '29.friends.hides-messages';
const KEYS = '29.friends.keys';

/** Online, a match is to 3 unless the host chooses otherwise (SET-5). */
const FRIENDS_DEFAULTS: Settings = { ...DEFAULT_SETTINGS, matchLength: 3 };

/** How many tables a device can go back to. Tables do not live longer than a day or so. */
export const MOST_KEYS = 20;

interface TableKey {
  readonly table: string;
  readonly key: string;
}

/** The part of `localStorage` that saving needs. Any of it may throw. */
export type TextStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The saved match and the settings used last. A browser may refuse to store
 * anything, so nothing here throws. `working` tells whether saving succeeds.
 */
export class Saves {
  readonly #openStore: () => TextStore;
  #working: boolean;
  /** For a browser that stores nothing, until the page is closed. */
  #unsavedKeys: readonly TableKey[] = [];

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
    return this.#settings(SETTINGS, DEFAULT_SETTINGS);
  }

  /** What the person used last when creating a table for friends. */
  loadHost(): { name: string; settings: Settings } {
    return { name: this.loadName(), settings: this.#settings(FRIENDS_SETTINGS, FRIENDS_DEFAULTS) };
  }

  saveHost(name: string, settings: Settings): void {
    this.saveName(name);
    this.#write(FRIENDS_SETTINGS, JSON.stringify(settings));
  }

  loadName(): string {
    return this.#read(NAME) ?? '';
  }

  saveName(name: string): void {
    this.#write(NAME, name);
  }

  /** Whether the ready-made messages of others are hidden. */
  loadHidesMessages(): boolean {
    return this.#read(HIDES_MESSAGES) === 'yes';
  }

  saveHidesMessages(hides: boolean): void {
    this.#write(HIDES_MESSAGES, hides ? 'yes' : 'no');
  }

  /**
   * This person's secret at a table, which opens their seat again. There is a new
   * one for each table, so that one table learns nothing about another.
   */
  keyFor(table: string): string {
    const known = this.#keys().find((other) => other.table === table);
    if (known) return known.key;
    const key = newKey();
    this.saveKey(table, key);
    return key;
  }

  saveKey(table: string, key: string): void {
    const keys = [{ table, key }, ...this.#keys().filter((other) => other.table !== table)];
    this.#unsavedKeys = keys.slice(0, MOST_KEYS);
    this.#write(KEYS, JSON.stringify(this.#unsavedKeys));
  }

  /** Newest first. */
  #keys(): readonly TableKey[] {
    try {
      const keys: unknown = JSON.parse(this.#read(KEYS) ?? '');
      if (Array.isArray(keys)) {
        return keys.map((entry) => {
          const { table, key } = objectFrom(entry);
          if (!isKey(table) || !isKey(key)) throw new Error('Not a key.');
          return { table, key };
        });
      }
    } catch {
      // There are none, or they cannot be read.
    }
    return this.#unsavedKeys;
  }

  #settings(key: string, defaults: Settings): Settings {
    try {
      return settingsFrom(JSON.parse(this.#read(key) ?? ''));
    } catch {
      return defaults;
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
