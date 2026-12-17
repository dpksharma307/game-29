import type { GameEvent } from '../engine/actions';
import type { Said } from '../match/online';
import styles from './Announcer.module.css';
import { inWords, phraseText, seatName, spokenText, type Viewer } from './text';

interface AnnouncerProps {
  dealEvents: readonly GameEvent[];
  /** The person listening. */
  you: Viewer;
  /** What they should do now, if anything. */
  prompt: string | null;
  /** Online, the ready-made messages being shown. */
  said?: readonly Said[];
  /** Online, that their time is nearly over. */
  warning?: string | null;
}

/**
 * Tells screen readers what happens. Events are added to a log, so that each is
 * read even when the next one follows quickly.
 */
export function Announcer({ dealEvents, you, prompt, said = [], warning }: AnnouncerProps) {
  return (
    <div className={styles.spoken}>
      <div role="log" aria-label="What has happened">
        {dealEvents.map((event, index) => (
          <p key={index}>{spokenText(event, you)}</p>
        ))}
      </div>
      <p role="status">{prompt && inWords(prompt)}</p>
      {warning !== undefined && <p role="status">{warning}</p>}
      {said.length > 0 && (
        <div role="log" aria-label="Messages">
          {said.map(({ id, seat, phrase }) => (
            <p key={id}>{`${seatName(seat, you)}: ${phraseText(phrase)}`}</p>
          ))}
        </div>
      )}
    </div>
  );
}
