import type { GameEvent } from '../engine/actions';
import styles from './Announcer.module.css';
import { inWords, spokenText } from './text';

interface AnnouncerProps {
  dealEvents: readonly GameEvent[];
  /** What South should do now, if anything. */
  prompt: string | null;
}

/**
 * Tells screen readers what happens. Events are added to a log, so that each is
 * read even when the next one follows quickly.
 */
export function Announcer({ dealEvents, prompt }: AnnouncerProps) {
  return (
    <div className={styles.spoken}>
      <div role="log" aria-label="What has happened">
        {dealEvents.map((event, index) => (
          <p key={index}>{spokenText(event)}</p>
        ))}
      </div>
      <p role="status">{prompt && inWords(prompt)}</p>
    </div>
  );
}
