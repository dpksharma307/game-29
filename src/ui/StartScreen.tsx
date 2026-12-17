import { useEffect, useRef, useState } from 'react';
import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import { HouseRules } from './HouseRules';
import { teamsFrom } from './seats';
import styles from './StartScreen.module.css';
import { teamName } from './text';

interface StartScreenProps {
  /** Where the person will sit. */
  you: Seat;
  lastUsed: Settings;
  /** A saved match could not be read. */
  damaged: boolean;
  /** Whether the browser allows saving. */
  saving: boolean;
  onStart: (settings: Settings) => void;
  /** Opens the other way to play, where there is one. */
  onFriends?: (() => void) | undefined;
}

/** Chooses the house rules for the next match (SET-1 to SET-3). */
export function StartScreen({ you, lastUsed, damaged, saving, onStart, onFriends }: StartScreenProps) {
  const [settings, setSettings] = useState(lastUsed);
  const [own, others] = teamsFrom(you);
  const page = useRef<HTMLElement>(null);
  // After a match, focus would otherwise be lost with the table.
  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus();
  }, []);
  return (
    <main ref={page} className={styles.page} tabIndex={-1}>
      <h1>29</h1>
      <p>{`${teamName(own, { seat: you })} play against ${teamName(others, { seat: you })}.`}</p>
      {damaged && (
        <p className={styles.notice} role="alert">
          Your saved match could not be read, so it cannot go on. Please start a new one.
        </p>
      )}
      {!saving && (
        <p className={styles.notice} role="alert">
          This browser does not allow saving. Your match will be lost when you close the page.
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onStart(settings);
        }}
      >
        <HouseRules you={you} settings={settings} onChange={setSettings} hasHelp />
        {onFriends ? (
          <div className={styles.ways}>
            <button type="submit">Play with computer</button>
            <button type="button" onClick={onFriends}>
              Play with friends
            </button>
          </div>
        ) : (
          <button type="submit">Start match</button>
        )}
      </form>
    </main>
  );
}
