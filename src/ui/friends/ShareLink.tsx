import { useState } from 'react';
import styles from './friends.module.css';

/** Sends the address of this table to friends, in whichever way the device offers. */
export function ShareLink() {
  const [outcome, setOutcome] = useState<'copied' | 'failed' | null>(null);

  const share = async () => {
    const url = location.href;
    // Only phones and tablets have a useful menu for sharing.
    if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
      try {
        await navigator.share({ title: '29', text: 'Play 29 with me:', url });
        return;
      } catch (error) {
        // The person closed the menu.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setOutcome('copied');
    } catch {
      setOutcome('failed');
    }
  };

  return (
    <div className={styles.share}>
      <button type="button" onClick={() => void share()}>
        Share link
      </button>
      <p role="status">{outcome === 'copied' && 'Link copied. Send it to your friends.'}</p>
      {outcome === 'failed' && (
        <label className={styles.name}>
          Copy this link
          <input
            type="text"
            readOnly
            value={location.href}
            onFocus={(event) => {
              event.target.select();
            }}
          />
        </label>
      )}
    </div>
  );
}
