import type { FinishedView, SeatView } from '../engine/view';
import styles from './DealResult.module.css';
import { pointsText, SEAT_NAMES, TEAM_NAMES } from './text';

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
      <p>{explanationFor(stage)}</p>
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

function titleFor({ matchWinner }: SeatView, { outcome }: FinishedView): string {
  if (matchWinner) {
    return matchWinner === 'south-north' ? 'You and North win the match!' : 'East and West win the match.';
  }
  if (outcome === 'cancelled') return 'Deal cancelled';
  return outcome === 'made' ? 'Bid made' : 'Bid failed';
}

function explanationFor(stage: FinishedView): string {
  if (stage.outcome === 'cancelled') {
    return 'Nobody asked for trump, so the score does not change. The same player deals again.';
  }
  const team = stage.bidder === 'south' || stage.bidder === 'north' ? 'south-north' : 'east-west';
  const pair = stage.pairDeclaredBy
    ? ` ${SEAT_NAMES[stage.pairDeclaredBy]} declared a pair, which changed the target from ${String(stage.bid)} to ${String(stage.target)}.`
    : '';
  const change = stage.outcome === 'made' ? 'gain 1 game point' : 'lose 1 game point';
  return `${TEAM_NAMES[team]} needed ${String(stage.target)} and took ${pointsText(stage.points[team])}.${pair} They ${change}.`;
}
