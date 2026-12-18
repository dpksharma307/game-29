import { KEPT_HOURS, KEPT_HOURS_UNSTARTED } from '../../match/protocol';
import { MOST_KEYS } from '../../match/saves';
import styles from './friends.module.css';
import { Page } from './Page';

const hours = (count: number) => (count === 1 ? 'an hour' : `${String(count)} hours`);

/** What is kept about the players of an online table, where, and for how long. */
export function Stored({ onBack }: { onBack: () => void }) {
  return (
    <Page title="What is stored?">
      <div className={styles.text}>
        <h2>On the server</h2>
        <p>
          The names, seats, house rules, cards and moves of your table, and when they were made. Also
          a code for each player’s browser, so that you get your own seat back. Anyone with the link
          can see the names and the score.
        </p>
        <p>
          The names of spectators are not stored. They are kept only while they watch. For a player or
          spectator whom the host sends away, the code of their browser is kept, so that they cannot
          come back.
        </p>
        <p>
          A table is deleted {hours(KEPT_HOURS)} after its last move, or after{' '}
          {hours(KEPT_HOURS_UNSTARTED)} if its match never starts. Cloudflare, which runs the server,
          may be able to restore deleted data for up to 30 days.
        </p>
        <p>
          Cloudflare sees your internet address, as the host of every website does. It uses it to limit
          how many tables one address creates. The game does not store it.
        </p>
        <p>Talk is encrypted and never recorded. The others’ devices see your internet address.</p>
        <h2>On this device</h2>
        <p>
          Your name, your choices and the keys to your last {MOST_KEYS} tables. Clearing the data of
          this website removes them.
        </p>
        <h2>Nowhere</h2>
        <p>There are no accounts, no ads and no tracking. The messages you send are not stored.</p>
      </div>
      <button type="button" onClick={onBack}>
        Back
      </button>
    </Page>
  );
}
