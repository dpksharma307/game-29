import { useState, type ReactNode } from 'react';
import type { Settings } from '../engine/settings';
import styles from './Rules.module.css';

interface RulesProps {
  settings: Settings;
  /** Something to say about this match, such as that it is not saved. */
  notice?: string | undefined;
  /** What leaving means. */
  leaveText: string;
  onLeave: () => void;
  /** More to do with this match. */
  children?: ReactNode;
}

/** The house rules of this match, a summary of the game, and the way out. */
export function Rules({ settings, notice, leaveText, onLeave, children }: RulesProps) {
  const [leaving, setLeaving] = useState(false);
  const { minimumBid, direction, lastTrickPoint, matchLength, doubling } = settings;
  const total = lastTrickPoint ? 29 : 28;
  return (
    <div className={styles.rules}>
      <h3>This match</h3>
      <ul>
        <li>Minimum bid: {minimumBid}</li>
        <li>Direction: {direction}</li>
        <li>Last-trick point: {lastTrickPoint ? 'on' : 'off'}</li>
        <li>Doubling: {doubling ? 'on' : 'off'}</li>
        <li>Match: first to {matchLength}</li>
      </ul>
      {notice && <p>{notice}</p>}
      {children}

      <h3>Cards</h3>
      <p>
        In every suit, from high to low: J, 9, A, 10, K, Q, 8, 7. A J is worth 3 points, a 9 is worth
        2, and an A or a 10 is worth 1. A deal has {total} points.
      </p>

      <h3>Bidding and trump</h3>
      <p>
        After four cards each, players bid how many points their team will take, from {minimumBid} to{' '}
        {total}. If the others pass, the dealer must bid. The highest bidder secretly chooses a trump
        suit, or Joker for no trump. Then everyone gets four more cards.
      </p>

      {doubling && (
        <>
          <h3>Doubling</h3>
          <p>
            Once trump is chosen, and before the last four cards, the bidder’s opponents may double.
            The bidding team may then redouble. It wins or loses 2 points in a doubled deal and 4 in
            a redoubled one. Taking less than half of the bid then costs nothing extra. A cancelled
            deal does not count.
          </p>
        </>
      )}

      <h3>Playing</h3>
      <p>
        Follow the suit that was led if you can. The highest card of that suit wins the trick, unless
        someone plays a trump after trump has been revealed. If the suit led is itself trump, its
        highest card always wins.
      </p>

      <h3>Asking for trump</h3>
      <p>
        If you cannot follow suit while trump is hidden, you may play any card, or ask for trump
        first. It is then shown to everyone, and you must play a trump if you have one. If nobody
        asks in the whole deal, it is cancelled.
      </p>

      <h3>The pair</h3>
      <p>
        The K and Q of trump in one hand are a pair. Once trump is revealed and your team wins a
        trick, you may declare it. It lowers the target by 4 for the bidding team, but not below{' '}
        {minimumBid}, or raises it by 4 for the other team, but not above {total}. With Joker there
        are no pairs.
      </p>

      <h3>Scoring</h3>
      <p>
        Only the bidding team’s score changes: +1 if it reaches the target and −1 if not, or −2 if it
        takes less than half of its bid. A team wins the match at +{matchLength} and loses it at −
        {matchLength}. One symbol is uncovered for each point, on the red six for plus and on the
        black six for minus.{matchLength === 3 && ' The crossed-out symbols are not used.'}
      </p>

      <div className={styles.leave}>
        {leaving ? (
          <>
            <p>{leaveText}</p>
            <button type="button" onClick={onLeave}>
              Yes, leave
            </button>
            <button
              type="button"
              onClick={() => {
                setLeaving(false);
              }}
            >
              No, stay
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setLeaving(true);
            }}
          >
            Leave this match
          </button>
        )}
      </div>
    </div>
  );
}
