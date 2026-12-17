import { useState } from 'react';
import { isNameTaken, usableName } from '../../match/names';
import { createTable } from '../../match/online';
import { newKey } from '../../match/protocol';
import type { Saves } from '../../match/saves';
import { HouseRules } from '../HouseRules';
import styles from './friends.module.css';
import { NameField } from './NameField';
import { Page } from './Page';
import { Stored } from './Stored';
import { problemText, troubleText } from './texts';

interface CreateTableProps {
  server: string;
  saves: Saves;
  onCreated: (table: string) => void;
  onLeave: () => void;
}

/** The host enters a name, chooses the house rules and creates a table. */
export function CreateTable({ server, saves, onCreated, onLeave }: CreateTableProps) {
  const [{ name, settings }, setHost] = useState(() => saves.loadHost());
  const [problem, setProblem] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isReading, setIsReading] = useState(false);

  const create = async () => {
    const usable = usableName(name);
    if (usable === null || isNameTaken(usable, [])) {
      setProblem(problemText(usable === null ? 'name-unusable' : 'name-taken'));
      return;
    }
    setProblem(null);
    setIsCreating(true);
    const key = newKey();
    const result = await createTable(server, { name: usable, settings, key });
    setIsCreating(false);
    if ('trouble' in result) {
      setProblem(troubleText(result.trouble));
      return;
    }
    saves.saveHost(usable, settings);
    saves.saveKey(result.table, key);
    onCreated(result.table);
  };

  if (isReading) {
    return (
      <Stored
        onBack={() => {
          setIsReading(false);
        }}
      />
    );
  }
  return (
    <Page title="Play with friends">
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (!isCreating) void create();
        }}
      >
        <NameField
          name={name}
          onChange={(changed) => {
            setHost({ name: changed, settings });
          }}
        />
        <HouseRules
          you="south"
          settings={settings}
          onChange={(changed) => {
            setHost({ name, settings: changed });
          }}
          isOnline
        />
        {problem && (
          <p className={styles.notice} role="alert">
            {problem}
          </p>
        )}
        <button type="submit" aria-disabled={isCreating}>
          {isCreating ? 'Creating…' : 'Create table'}
        </button>
      </form>
      <div className={styles.ways}>
        <button type="button" className={styles.quiet} onClick={onLeave}>
          Back
        </button>
        <button
          type="button"
          className={styles.quiet}
          onClick={() => {
            setIsReading(true);
          }}
        >
          What is stored?
        </button>
      </div>
    </Page>
  );
}
