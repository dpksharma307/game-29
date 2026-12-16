import type { Action } from '../engine/actions';
import type { Trump } from '../engine/cards';
import type { SeatView } from '../engine/view';
import styles from './Controls.module.css';
import { isRed, trumpName, trumpText } from './text';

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
 * Whether South is choosing a card while trump is hidden, but may not ask. The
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

function promptFor({ deal }: SeatView, actions: readonly Action[]): string | null {
  if (actions.length === 0 || !deal) return null;
  const { stage } = deal;
  switch (stage.name) {
    case 'auction':
      return 'Your turn: bid, or pass.';
    case 'choosing-trump':
      return `You won the auction at ${String(stage.bid)}. Choose trump, or Joker for no trump. Only you will know.`;
    case 'playing':
      if (stage.pairOffered) return `You hold the K and Q of trump (${stage.trump ?? ''}).`;
      if (stage.mustPlayTrump && stage.trump === 'joker') return 'It is Joker: no suit is trump. Play any card.';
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
