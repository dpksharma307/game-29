import { useEffect, useState } from 'react';
import { PHRASE_PAUSE, PHRASES, type Phrase } from '../../match/protocol';
import { Panel } from '../Panel';
import { phraseText } from '../text';
import styles from './friends.module.css';

interface PhrasesProps {
  hidesOthers: boolean;
  onHideOthers: (hides: boolean) => void;
  onSay: (phrase: Phrase) => void;
  /** Opens the panel about the conversation, for someone who is in it. */
  onTalkers: (() => void) | null;
}

/** The ready-made messages. Choosing one closes the panel. */
export function Phrases({ hidesOthers, onHideOthers, onSay, onTalkers }: PhrasesProps) {
  const [isResting, setIsResting] = useState(false);
  useEffect(() => {
    if (!isResting) return;
    // A little longer than the server asks for, because the message takes time to arrive.
    const timer = setTimeout(() => {
      setIsResting(false);
    }, PHRASE_PAUSE + 300);
    return () => {
      clearTimeout(timer);
    };
  }, [isResting]);

  return (
    <Panel title="Say" corner="bottom">
      <form method="dialog" className={styles.phrases}>
        {PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="submit"
            aria-disabled={isResting}
            onClick={(event) => {
              if (isResting) {
                event.preventDefault();
                return;
              }
              onSay(phrase);
              setIsResting(true);
            }}
          >
            {phraseText(phrase)}
          </button>
        ))}
      </form>
      <p role="status">{isResting && 'You can send another one in a few seconds.'}</p>
      <label className={styles.hide}>
        <input
          type="checkbox"
          checked={hidesOthers}
          onChange={(event) => {
            onHideOthers(event.target.checked);
          }}
        />
        Hide messages from others
      </label>
      {onTalkers && (
        <button
          type="button"
          className={styles.wide}
          onClick={(event) => {
            event.currentTarget.closest('dialog')?.close();
            onTalkers();
          }}
        >
          Who is talking
        </button>
      )}
    </Panel>
  );
}
