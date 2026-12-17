import { useState } from 'react';
import type { Seat } from '../../engine/seats';
import type { Settings } from '../../engine/settings';
import type { MemberView } from '../../match/protocol';
import { Confirm } from '../Confirm';
import { HouseRules } from '../HouseRules';
import styles from './friends.module.css';
import { Page } from './Page';

interface ManageTableProps {
  you: Seat;
  members: readonly MemberView[];
  settings: Settings;
  onRemove: (seat: Seat) => void;
  onChangeSettings: (settings: Settings) => void;
  onBack: () => void;
}

/** What only the host can do in the waiting room. */
export function ManageTable(props: ManageTableProps) {
  const { you, members, settings, onRemove, onChangeSettings, onBack } = props;
  const [draft, setDraft] = useState<Settings | null>(null);

  if (draft) {
    return (
      <Page title="House rules">
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            onChangeSettings(draft);
            onBack();
          }}
        >
          <HouseRules you={you} settings={draft} onChange={setDraft} isOnline />
          <button type="submit">Use these rules</button>
        </form>
        <button type="button" className={styles.quiet} onClick={onBack}>
          Back without changes
        </button>
      </Page>
    );
  }
  return (
    <Page title="Manage table">
      <button
        type="button"
        onClick={() => {
          setDraft(settings);
        }}
      >
        Change house rules
      </button>
      {members
        .filter(({ seat }) => seat !== you)
        .map(({ seat, name }) => (
          <Confirm
            key={seat}
            text={`Remove ${name}`}
            question={`Remove ${name} from this table for good?`}
            yes="Yes, remove"
            no="No"
            onYes={() => {
              onRemove(seat);
            }}
          />
        ))}
      <button type="button" className={styles.quiet} onClick={onBack}>
        Back
      </button>
    </Page>
  );
}
