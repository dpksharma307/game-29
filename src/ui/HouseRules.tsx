import type { Seat } from '../engine/seats';
import type { Settings } from '../engine/settings';
import styles from './HouseRules.module.css';
import { seatsFrom } from './seats';
import { compassName } from './text';

interface HouseRulesProps {
  /** Where the person will sit. */
  you: Seat;
  settings: Settings;
  onChange: (settings: Settings) => void;
  /** Whether each choice is explained. */
  hasHelp?: boolean;
  /** Whether the match is played online, where more can be chosen (SET-5, SET-6). */
  isOnline?: boolean;
}

/** Chooses the house rules for the next match (SET-1 to SET-3, online also SET-5 and SET-6). */
export function HouseRules({ you, settings, onChange, hasHelp, isOnline }: HouseRulesProps) {
  const [, right, , left] = seatsFrom(you);
  const minimumBid = (
    <Choice
      legend="Minimum bid"
      help={hasHelp ? 'The lowest bid in an auction, and the lowest target after a pair.' : null}
      options={[
        { value: 16, label: '16' },
        { value: 17, label: '17' },
      ]}
      chosen={settings.minimumBid}
      onChoose={(minimumBid) => {
        onChange({ ...settings, minimumBid });
      }}
    />
  );
  const direction = (
    <Choice
      legend="Direction"
      help={hasHelp ? `Counter-clockwise, ${compassName(right)} plays after you. Clockwise, ${compassName(left)} does.` : null}
      options={[
        { value: 'counter-clockwise', label: 'Counter-clockwise' },
        { value: 'clockwise', label: 'Clockwise' },
      ]}
      chosen={settings.direction}
      onChoose={(direction) => {
        onChange({ ...settings, direction });
      }}
    />
  );
  const lastTrickPoint = (
    <Choice
      legend="Last-trick point"
      help={hasHelp ? 'One extra point for the last trick. A deal is then worth 29 points instead of 28.' : null}
      options={[
        { value: false, label: 'Off' },
        { value: true, label: 'On' },
      ]}
      chosen={settings.lastTrickPoint}
      onChoose={(lastTrickPoint) => {
        onChange({ ...settings, lastTrickPoint });
      }}
    />
  );
  return (
    <>
      {isOnline && (
        <Choice
          legend="Match"
          help={null}
          options={[
            { value: 3, label: 'First to 3' },
            { value: 6, label: 'First to 6' },
          ]}
          chosen={settings.matchLength}
          onChoose={(matchLength) => {
            onChange({ ...settings, matchLength });
          }}
        />
      )}
      {isOnline && (
        <Choice
          legend="Time for a turn"
          help={null}
          options={[
            { value: 30, label: '30 seconds' },
            { value: 60, label: '60 seconds' },
          ]}
          chosen={settings.turnTime}
          onChoose={(turnTime) => {
            onChange({ ...settings, turnTime });
          }}
        />
      )}
      {isOnline ? (
        <>
          <div className={styles.row}>
            {minimumBid}
            {lastTrickPoint}
          </div>
          {direction}
        </>
      ) : (
        <>
          {minimumBid}
          {direction}
          {lastTrickPoint}
        </>
      )}
    </>
  );
}

interface ChoiceProps<T> {
  legend: string;
  help: string | null;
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
      {help && <p>{help}</p>}
    </fieldset>
  );
}
