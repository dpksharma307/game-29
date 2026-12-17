import type { Action } from '../engine/actions';
import type { Trump } from '../engine/cards';
import type { SeatView } from '../engine/view';
import styles from './Controls.module.css';
import { promptFor } from './prompt';
import { isRed, trumpName, trumpText, type Viewer } from './text';

interface ControlsProps {
  view: SeatView;
  you: Viewer;
  actions: readonly Action[];
  onAct: (action: Action) => void;
}

/** What the player can do now, apart from playing a card from the hand. */
export function Controls({ view, you, actions, onAct }: ControlsProps) {
  const prompt = promptFor(view, actions, you);
  return (
    <div className={styles.controls}>
      {prompt && <p className={styles.prompt}>{prompt}</p>}
      <div
        className={view.deal?.stage.name === 'auction' ? styles.bids : styles.buttons}
        data-many={actions.length > 14}
      >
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
                  key={action.trump}
                  type="button"
                  className={trumpClass(action.trump)}
                  aria-label={`Choose ${trumpName(action.trump)}`}
                  onClick={act}
                >
                  {trumpText(action.trump)}
                </button>
              );
            case 'double':
            case 'redouble':
              return (
                <button key="raise" type="button" className={styles.wide} onClick={act}>
                  {action.type === 'double' ? 'Double' : 'Redouble'}
                </button>
              );
            case 'decline-double':
              return (
                <button key="decline-double" type="button" className={styles.wide} onClick={act}>
                  No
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
        {refusesToAsk(view, actions) && (
          <button
            type="button"
            className={styles.wide}
            data-dimmed="true"
            aria-disabled="true"
            onClick={() => {
              onAct({ type: 'ask-for-trump' });
            }}
          >
            Ask for trump
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Whether the player is choosing a card while trump is hidden, but may not ask. The
 * button is then dimmed, and choosing it explains why (MSG-3, MSG-4).
 */
function refusesToAsk({ deal }: SeatView, actions: readonly Action[]): boolean {
  return (
    deal?.stage.name === 'playing' &&
    !deal.stage.trumpRevealed &&
    actions.some((action) => action.type === 'play') &&
    !actions.some((action) => action.type === 'ask-for-trump')
  );
}

function trumpClass(trump: Trump): string | undefined {
  if (trump === 'joker') return styles.joker;
  return `${styles.suit ?? ''} ${isRed(trump) ? (styles.red ?? '') : ''}`;
}
