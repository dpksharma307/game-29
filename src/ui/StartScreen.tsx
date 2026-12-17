import { useEffect, useRef, useState } from 'react';
import type { Settings } from '../engine/settings';
import styles from './StartScreen.module.css';

interface StartScreenProps {
  lastUsed: Settings;
  /** A saved match could not be read. */
  damaged: boolean;
  /** Whether the browser allows saving. */
  saving: boolean;
  onStart: (settings: Settings) => void;
}

/** Chooses the house rules for the next match (SET-1 to SET-3). */
export function StartScreen({ lastUsed, damaged, saving, onStart }: StartScreenProps) {
  const [settings, setSettings] = useState(lastUsed);
  const page = useRef<HTMLElement>(null);
  // After a match, focus would otherwise be lost with the table.
  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus();
  }, []);
  return (
    <main ref={page} className={styles.page} tabIndex={-1}>
      <h1>29</h1>
      <p>You and North play against East and West.</p>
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
        <Choice
          legend="Minimum bid"
          help="The lowest bid in an auction, and the lowest target after a pair."
          options={[
            { value: 16, label: '16' },
            { value: 17, label: '17' },
          ]}
          chosen={settings.minimumBid}
          onChoose={(minimumBid) => {
            setSettings({ ...settings, minimumBid });
          }}
        />
        <Choice
          legend="Direction"
          help="Counter-clockwise, East plays after you. Clockwise, West does."
          options={[
            { value: 'counter-clockwise', label: 'Counter-clockwise' },
            { value: 'clockwise', label: 'Clockwise' },
          ]}
          chosen={settings.direction}
          onChoose={(direction) => {
            setSettings({ ...settings, direction });
          }}
        />
        <Choice
          legend="Last-trick point"
          help="One extra point for the last trick. A deal is then worth 29 points instead of 28."
          options={[
            { value: false, label: 'Off' },
            { value: true, label: 'On' },
          ]}
          chosen={settings.lastTrickPoint}
          onChoose={(lastTrickPoint) => {
            setSettings({ ...settings, lastTrickPoint });
          }}
        />
        <button type="submit">Start match</button>
      </form>
    </main>
  );
}

interface ChoiceProps<T> {
  legend: string;
  help: string;
  options: readonly { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}

function Choice<const T>({ legend, help, options, chosen, onChoose }: ChoiceProps<T>) {
  return (
    <fieldset className={styles.choice}>
      <legend>{legend}</legend>
      <div className={styles.options}>
        {options.map(({ value, label }) => (
          <label key={label}>
            <input
              type="radio"
              name={legend}
              checked={value === chosen}
              onChange={() => {
                onChoose(value);
              }}
            />
            {label}
          </label>
        ))}
      </div>
      <p>{help}</p>
    </fieldset>
  );
}
