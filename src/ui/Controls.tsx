import type { Action } from '../engine/actions';
import type { SeatView } from '../engine/view';
import styles from './Controls.module.css';
import { isRed, suitName } from './text';

interface ControlsProps {
  view: SeatView;
  actions: readonly Action[];
  onAct: (action: Action) => void;
}

/** What South can do now, apart from playing a card from the hand. */
export function Controls({ view, actions, onAct }: ControlsProps) {
  const prompt = promptFor(view, actions);
  return (
    <div className={styles.controls}>
      {prompt && <p className={styles.prompt}>{prompt}</p>}
      <div className={view.deal?.stage.name === 'auction' ? styles.bids : styles.buttons}>
        {actions.map((action) => {
          const act = () => {
            onAct(action);
          };
          switch (action.type) {
            case 'pass':
              return (
                <button key="pass" type="button" onClick={act}>
                  Pass
                </button>
              );
            case 'bid':
              return (
                <button key={action.bid} type="button" aria-label={`Bid ${String(action.bid)}`} onClick={act}>
                  {action.bid}
                </button>
              );
            case 'choose-trump':
              return (
                <button
                  key={action.suit}
                  type="button"
                  className={`${styles.suit ?? ''} ${isRed(action.suit) ? (styles.red ?? '') : ''}`}
                  aria-label={`Choose ${suitName(action.suit)}`}
                  onClick={act}
                >
                  {action.suit}
                </button>
              );
            case 'ask-for-trump':
              return (
                <button key="ask" type="button" className={styles.wide} onClick={act}>
                  Ask for trump
                </button>
              );
            case 'declare-pair':
              return (
                <button key="declare" type="button" className={styles.wide} onClick={act}>
                  Declare the pair
                </button>
              );
            case 'decline-pair':
              return (
                <button key="decline" type="button" className={styles.wide} onClick={act}>
                  Not now
                </button>
              );
            case 'play':
              return null;
          }
        })}
      </div>
    </div>
  );
}

function promptFor({ deal }: SeatView, actions: readonly Action[]): string | null {
  if (actions.length === 0 || !deal) return null;
  const { stage } = deal;
  switch (stage.name) {
    case 'auction':
      return 'Your turn: bid, or pass.';
    case 'choosing-trump':
      return `You won the auction at ${String(stage.bid)}. Choose trump. Only you will know it.`;
    case 'playing':
      if (stage.pairOffered) return `You hold the K and Q of trump (${stage.trump ?? ''}).`;
      if (stage.mustPlayTrump) return `Trump is ${stage.trump ?? ''}. Now play a card.`;
      if (stage.trick.length === 0) return 'Your turn: lead any card.';
      if (actions.some((action) => action.type === 'ask-for-trump')) {
        return 'You cannot follow suit: play any card, or ask for trump first.';
      }
      return 'Your turn: play a card.';
    case 'finished':
      return null;
  }
}
