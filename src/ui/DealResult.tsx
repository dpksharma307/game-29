import type { ReactNode } from 'react';
import type { FinishedView, SeatView } from '../engine/view';
import styles from './DealResult.module.css';
import { teamsFrom } from './seats';
import { resultText, teamName, type Viewer } from './text';

interface DealResultProps {
  view: SeatView;
  you: Viewer;
  stage: FinishedView;
  /** The buttons that move on. */
  children: ReactNode;
}

/** Explains how the deal ended, and moves on. */
export function DealResult({ view, you, stage, children }: DealResultProps) {
  return (
    <section className={styles.result} aria-labelledby="result-title">
      <h2 id="result-title">{titleFor(view, stage, you)}</h2>
      <p>{resultText(view.settings, stage, you)}</p>
      {children}
    </section>
  );
}

function titleFor({ matchWinner, seat }: SeatView, { outcome }: FinishedView, you: Viewer): string {
  if (matchWinner) {
    const [own] = teamsFrom(seat);
    return `${teamName(matchWinner, you)} win the match${matchWinner === own ? '!' : '.'}`;
  }
  if (outcome === 'cancelled') return 'Deal cancelled';
  return outcome === 'made' ? 'Bid made' : 'Bid failed';
}
