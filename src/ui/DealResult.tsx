import type { FinishedView, SeatView } from '../engine/view';
import styles from './DealResult.module.css';
import { teamsFrom } from './seats';
import { resultText, teamName } from './text';

interface DealResultProps {
  view: SeatView;
  stage: FinishedView;
  onNextDeal: () => void;
  onNewMatch: () => void;
}

/** Explains how the deal ended, and moves on. */
export function DealResult({ view, stage, onNextDeal, onNewMatch }: DealResultProps) {
  const { matchWinner } = view;
  return (
    <section className={styles.result} aria-labelledby="result-title">
      <h2 id="result-title">{titleFor(view, stage)}</h2>
      <p>{resultText(view.settings, stage, view.seat)}</p>
      {matchWinner ? (
        <button type="button" onClick={onNewMatch}>
          New match
        </button>
      ) : (
        <button type="button" onClick={onNextDeal}>
          Next deal
        </button>
      )}
    </section>
  );
}

function titleFor({ matchWinner, seat }: SeatView, { outcome }: FinishedView): string {
  if (matchWinner) {
    const [own] = teamsFrom(seat);
    return `${teamName(matchWinner, seat)} win the match${matchWinner === own ? '!' : '.'}`;
  }
  if (outcome === 'cancelled') return 'Deal cancelled';
  return outcome === 'made' ? 'Bid made' : 'Bid failed';
}
