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
  /** Whether the match length can be chosen (SET-5). */
  hasLength?: boolean;
}

/** Chooses the house rules for the next match (SET-1 to SET-3, SET-5). */
export function HouseRules({ you, settings, onChange, hasHelp, hasLength }: HouseRulesProps) {
  const [, right, , left] = seatsFrom(you);
  return (
    <>
      {hasLength && (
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
