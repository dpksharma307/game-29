import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Action } from '../engine/actions';
import type { Card } from '../engine/cards';
import type { Seat } from '../engine/seats';
import type { SeatView } from '../engine/view';
import type { GameSession } from '../match/session';
import { Announcer } from './Announcer';
import { CardFace } from './CardFace';
import { Controls } from './Controls';
import { DealResult } from './DealResult';
import { LastTrick } from './LastTrick';
import { messageText } from './messages';
import { promptFor } from './prompt';
import { Panel } from './Panel';
import { Reveal } from './Reveal';
import { Rules } from './Rules';
import { Scoreboard } from './Scoreboard';
import { positionOf, seatsFrom, type Position } from './seats';
import styles from './Table.module.css';
import { askingText, compassName, eventText, seatName } from './text';

const ROLES: Readonly<Record<Position, string>> = {
  bottom: 'You',
  right: 'Opponent',
  top: 'Your partner',
  left: 'Opponent',
};

interface TableProps {
  session: GameSession;
  /** Whether the match is being saved. */
  isSaving: () => boolean;
  /** Ends this match, finished or not, and goes back to the start screen. */
  onLeave: () => void;
}

export function Table({ session, isSaving, onLeave }: TableProps) {
  const { view, hand, actions, trick, trickWinner, reveal, lastTrick, events, dealEvents } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const [message, setMessage] = useState<string | null>(null);

  // Once the player acts, the button that was used is gone, and keyboard focus with it.
  // It then moves to the area with the next buttons. It moves only then, because
  // moving it while others play would interrupt a screen reader.
  const controls = useRef<HTMLDivElement>(null);
  const hasActed = useRef(true);
  useEffect(() => {
    if (hasActed.current && document.activeElement === document.body) controls.current?.focus();
    hasActed.current = false;
  });

  const startDeal = () => {
    hasActed.current = true;
    session.startDeal();
  };
  const act = (action: Action) => {
    hasActed.current = true;
    const refusal = session.act(action);
    setMessage(refusal && messageText(refusal));
  };

  // Nobody plays while a panel covers the table.
  const pause = () => {
    session.stop();
  };
  const resume = () => {
    session.start();
  };

  const you = view.seat;
  const stage = view.deal?.stage;
  const result = stage?.name === 'finished' && !trickWinner ? stage : null;
  const toAct = trickWinner ? null : turnOf(view);

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>29</h1>
      <Scoreboard view={view} revealing={reveal !== null} />

      <div className={styles.table}>
        <ul role="list" className={styles.seats} aria-label="Card table">
          {seatsFrom(you).map((seat) => {
            const position = positionOf(seat, you);
            return (
              <li
                key={seat}
                className={seatClass(position, seat === toAct)}
                style={{ gridArea: position }}
                aria-current={seat === toAct ? 'step' : undefined}
              >
                <span className={styles.name}>{compassName(seat)}</span>
                <span>{ROLES[position]}</span>
                <span className={styles.note}>
                  {seatNotes(view, seat, seat === toAct, seat === trickWinner)}
                </span>
              </li>
            );
          })}
        </ul>
        <div className={styles.center} data-empty={result !== null}>
          <div className={styles.trick} role="group" aria-label="Current trick">
            {trick.map(({ seat, card }) => (
              <div
                key={seat}
                className={`${styles.played ?? ''} ${seat === trickWinner ? (styles.winner ?? '') : ''}`}
                data-from={positionOf(seat, you)}
                style={{ gridArea: positionOf(seat, you) }}
              >
                <CardFace card={card} playedBy={seatName(seat, you)} />
              </div>
            ))}
          </div>
        </div>
        {reveal && <Reveal trump={reveal.trump} seat={reveal.seat} you={you} />}
        <Panel title="Rules" corner="left" onOpen={pause} onClose={resume}>
          <Rules settings={view.settings} saving={isSaving()} onLeave={onLeave} />
        </Panel>
        {lastTrick && (
          <Panel title="Last trick" corner="right" onOpen={pause} onClose={resume}>
            <LastTrick trick={lastTrick} you={you} />
          </Panel>
        )}
      </div>

      <div className={styles.news}>
        {message ? (
          <p className={styles.message} role="alert">
            {message}
          </p>
        ) : (
          <p>{reveal
              ? askingText(reveal.seat, you)
              : events.map((event) => eventText(event, you)).join(' ')}</p>
        )}
      </div>
      <Announcer dealEvents={dealEvents} you={you} prompt={result ? null : promptFor(view, actions)} />

      <div
        ref={controls}
        className={styles.controls}
        role="group"
        aria-label="Your move"
        tabIndex={-1}
      >
        {result ? (
          <DealResult
            view={view}
            stage={result}
            onNextDeal={startDeal}
            onNewMatch={onLeave}
          />
        ) : (
          <>
            <Controls view={view} actions={actions} onAct={act} />
            <Hand hand={hand} actions={actions} onPlay={act} />
          </>
        )}
      </div>
    </main>
  );
}

interface HandProps {
  hand: readonly Card[];
  actions: readonly Action[];
  onPlay: (action: Action) => void;
}

/** The player's cards. An illegal card is dimmed, but choosing it explains why. */
function Hand({ hand, actions, onPlay }: HandProps) {
  const playable = actions.flatMap((action) => (action.type === 'play' ? [action.card] : []));
  const mayPlay = playable.length > 0;
  return (
    <div className={styles.hand} role="group" aria-label="Your hand">
      {hand.map((card) => (
        <button
          key={card}
          type="button"
          className={styles.handCard}
          data-dimmed={mayPlay && !playable.includes(card)}
          aria-disabled={!playable.includes(card)}
          onClick={() => {
            if (mayPlay) onPlay({ type: 'play', card });
          }}
        >
          <CardFace card={card} />
        </button>
      ))}
    </div>
  );
}

function seatClass(position: Position, active: boolean): string {
  const across = position === 'top' || position === 'bottom';
  return [styles.seat, across && styles.across, active && styles.active].filter(Boolean).join(' ');
}

function turnOf({ deal }: SeatView): Seat | null {
  const stage = deal?.stage;
  if (stage?.name === 'auction' || stage?.name === 'playing') return stage.turn;
  return stage?.name === 'choosing-trump' ? stage.bidder : null;
}

function seatNotes(view: SeatView, seat: Seat, isTurn: boolean, wonTrick: boolean): string {
  const stage = view.deal?.stage;
  if (!stage) return '';
  const notes: string[] = [];
  if (wonTrick) notes.push('Won the trick');
  if (isTurn) notes.push(seat === view.seat ? 'Your turn' : 'Thinking…');
  if (stage.name === 'auction') {
    if (stage.passed.includes(seat)) notes.push('Passed');
    if (stage.highest?.seat === seat) notes.push(`Bid ${String(stage.highest.bid)}`);
  } else if (stage.bidder === seat) {
    notes.push('Bidder');
  }
  if ((stage.name === 'playing' || stage.name === 'finished') && stage.pairDeclaredBy === seat) {
    notes.push('Pair');
  }
  if (view.dealer === seat) notes.push('Dealer');
  return notes.join(' · ');
}
