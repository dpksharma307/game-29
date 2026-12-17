import type { GameEvent } from '../engine/actions';
import type { Seat } from '../engine/seats';
import styles from './Announcer.module.css';
import { inWords, spokenText } from './text';

interface AnnouncerProps {
  dealEvents: readonly GameEvent[];
  /** The seat of the person listening. */
  you: Seat;
  /** What they should do now, if anything. */
  prompt: string | null;
}

/**
 * Tells screen readers what happens. Events are added to a log, so that each is
 * read even when the next one follows quickly.
 */
export function Announcer({ dealEvents, you, prompt }: AnnouncerProps) {
  return (
    <div className={styles.spoken}>
      <div role="log" aria-label="What has happened">
        {dealEvents.map((event, index) => (
          <p key={index}>{spokenText(event, you)}</p>
        ))}
      </div>
      <p role="status">{prompt && inWords(prompt)}</p>
    </div>
  );
}
