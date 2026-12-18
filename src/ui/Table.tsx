import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Action, Refusal } from '../engine/actions';
import type { Card } from '../engine/cards';
import type { Seat } from '../engine/seats';
import type { SeatView } from '../engine/view';
import type { OnlineState, Said } from '../match/online';
import type { Snapshot } from '../match/session';
import { Announcer } from './Announcer';
import { CardFace } from './CardFace';
import { Controls } from './Controls';
import { DealResult } from './DealResult';
import { LastTrick } from './LastTrick';
import { messageText } from './messages';
import { promptFor } from './prompt';
import { Panel } from './Panel';
import { Reveal } from './Reveal';
import { Scoreboard } from './Scoreboard';
import { FEW_SECONDS, useSecondsLeft } from './seconds';
import { Speaking } from './Speaking';
import { positionOf, seatsFrom, type Position } from './seats';
import styles from './Table.module.css';
import { askingText, eventText, saidText, seatLabel, seatName, type Names, type Viewer } from './text';

const ROLES: Readonly<Record<Position, string>> = {
  bottom: 'You',
  right: 'Opponent',
  top: 'Your partner',
  left: 'Opponent',
};

/** What only an online table shows. */
export interface OnlineExtras {
  /** The names of the people. Bots have none. */
  names: Names;
  /** Who is not connected at the moment. */
  away: readonly Seat[];
  /** For whom a bot is playing (TIME-3). */
  bots: readonly Seat[];
  /** Who is ready for the next deal. */
  ready: readonly Seat[];
  /** Whose time is running (TIME-1). */
  clock: OnlineState['clock'];
  /** Whether a bot has just played this player's turn (TIME-2). */
  isTimeUp: boolean;
  /** Offered instead of the player's moves while a bot plays for them. */
  playOn: ReactNode;
  said: readonly Said[];
  /** Why the last action was not allowed. */
  refusal: Refusal | null;
  /** Whether this player's own connection is lost. */
  isLost: boolean;
  /** The panel with the ready-made messages. */
  phrases: ReactNode;
  /** The panel for talking, if there is one. */
  talk: ReactNode;
  /** Who is speaking now, as far as this device hears it. */
  speaking: ReadonlySet<Seat>;
  /** The names of those who watch each seat (WATCH-3). */
  watchers?: Partial<Record<Seat, readonly string[]>>;
  /** For a spectator: shown instead of a player's moves (WATCH-2). */
  watching?: ReactNode;
}

interface TableProps {
  snapshot: Snapshot;
  /** Carries out an action. It may return at once why the action is illegal. */
  onAct: (action: Action) => Refusal | null;
  /** Called while a panel covers the table, and after it. */
  onPause?: () => void;
  onResume?: () => void;
  /** What the rules panel shows. */
  rules: ReactNode;
  /** The buttons below the result of a deal. */
  resultActions: ReactNode;
  online?: OnlineExtras;
}

const nothing = () => undefined;

export function Table({
  snapshot,
  onAct,
  onPause = nothing,
  onResume = nothing,
  rules,
  resultActions,
  online,
}: TableProps) {
  const { view, hand, trick, trickWinner, reveal, lastTrick, events, dealEvents } = snapshot;
  // Without a connection nothing can be done, so nothing is offered.
  const actions = online?.isLost ? [] : snapshot.actions;
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const shownRefusal = online?.refusal ?? refusal;
  const clock = online?.clock ?? null;
  const seconds = useSecondsLeft(clock?.endsAt ?? null);
  const isUrgent = seconds !== null && seconds <= FEW_SECONDS;

  const stage = view.deal?.stage;
  const result = stage?.name === 'finished' && !trickWinner ? stage : null;

  // Once the player acts, the button that was used is gone, and keyboard focus with it.
  // It then moves to the area with the next buttons. It moves only then, because
  // moving it while others play would interrupt a screen reader.
  const controls = useRef<HTMLDivElement>(null);
  const hasActed = useRef(true);
  useEffect(() => {
    if (hasActed.current && document.activeElement === document.body) controls.current?.focus();
    // Moving on from a result may take until the others are ready too.
    if (!result) hasActed.current = false;
    // Online, the answer to an action comes later, with a new snapshot.
  }, [snapshot, result]);

  const act = (action: Action) => {
    hasActed.current = true;
    setRefusal(onAct(action));
  };

  const you: Viewer = { seat: view.seat, ...(online && { names: online.names }) };
  // Online, names take more room, so a table without cards gives up its space for them.
  const hasNoCards = online !== undefined && stage?.name !== 'playing' && trick.length === 0;
  const toAct = trickWinner ? null : turnOf(view);

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>29</h1>
      <Scoreboard view={view} you={you} revealing={reveal !== null} />

      <div className={styles.table}>
        <ul role="list" className={styles.seats} aria-label="Card table">
          {seatsFrom(you.seat).map((seat) => {
            const position = positionOf(seat, you.seat);
            return (
              <li
                key={seat}
                className={seatClass(position, seat === toAct)}
                style={{ gridArea: position }}
                aria-current={seat === toAct ? 'step' : undefined}
              >
                {online?.speaking.has(seat) && <Speaking />}
                <SeatLabel seat={seat} names={online?.names} />
                {/* Online, names need the room, and the scoreboard shows the teams. */}
                <span className={online && ROLES[position] === 'Opponent' ? styles.spoken : undefined}>
                  {ROLES[position]}
                </span>
                <span className={styles.note}>
                  {seat === clock?.seat && seconds !== null && (
                    <span className={styles.clock} data-urgent={isUrgent}>
                      {seconds} s{isUrgent && ' left'}
                    </span>
                  )}{' '}
                  {[
                    ...onlineNotes(seat, result !== null, online),
                    ...seatNotes(view, seat, seat === toAct, seat === trickWinner, seat === clock?.seat),
                  ].join(' · ')}
                </span>
                {online?.said
                  .filter((said) => said.seat === seat)
                  .map((said) => (
                    // Read aloud by the announcer.
                    <span key={said.id} className={styles.bubble} aria-hidden="true">
                      {saidText(said)}
                    </span>
                  ))}
              </li>
            );
          })}
        </ul>
        <div className={styles.center} data-empty={result !== null || hasNoCards}>
          <div className={styles.trick} role="group" aria-label="Current trick">
            {trick.map(({ seat, card }) => (
              <div
                key={seat}
                className={`${styles.played ?? ''} ${seat === trickWinner ? (styles.winner ?? '') : ''}`}
                data-from={positionOf(seat, you.seat)}
                style={{ gridArea: positionOf(seat, you.seat) }}
              >
                <CardFace card={card} playedBy={seatName(seat, you)} />
              </div>
            ))}
          </div>
        </div>
        {reveal && <Reveal trump={reveal.trump} seat={reveal.seat} you={you} />}
        <Panel title="Rules" corner="left" onOpen={onPause} onClose={onResume}>
          {rules}
        </Panel>
        {lastTrick && (
          <Panel title="Last trick" corner="right" onOpen={onPause} onClose={onResume}>
            <LastTrick trick={lastTrick} you={you} />
          </Panel>
        )}
        {online?.talk}
        {online?.phrases}
      </div>

      <div className={styles.news} data-short={online !== undefined && result !== null}>
        {online?.isLost ? (
          <p className={styles.message} role="alert">
            The connection is lost. Connecting again…
          </p>
        ) : shownRefusal ? (
          <p className={styles.message} role="alert">
            {messageText(shownRefusal)}
          </p>
        ) : online?.isTimeUp && !result && !online.bots.includes(you.seat) ? (
          <p className={styles.message} role="alert">
            Time is up. A bot played for you.
          </p>
        ) : online && result ? null : (
          <p>{reveal
              ? askingText(reveal.seat, you)
              : events.map((event) => eventText(event, you)).join(' ')}</p>
        )}
      </div>
      <Announcer
        dealEvents={dealEvents}
        you={you}
        prompt={result ? null : promptFor(view, actions, you)}
        {...(online && {
          said: online.said,
          warning: isUrgent && clock?.seat === you.seat ? `${String(FEW_SECONDS)} seconds left.` : null,
        })}
      />

      <div
        ref={controls}
        className={styles.controls}
        role="group"
        aria-label="Your move"
        tabIndex={-1}
      >
        {result ? (
          <div
            onClickCapture={() => {
              hasActed.current = true;
            }}
          >
            <DealResult view={view} you={you} stage={result}>
              {resultActions}
            </DealResult>
          </div>
        ) : (
          <>
            {online?.watching ? (
              online.watching
            ) : online?.bots.includes(you.seat) && !online.isLost ? (
              <div
                onClickCapture={() => {
                  hasActed.current = true;
                }}
              >
                {online.playOn}
              </div>
            ) : (
              <Controls view={view} you={you} actions={actions} onAct={act} />
            )}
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

/** "East", or online a name that is cut off if it is long, and then the seat. */
function SeatLabel({ seat, names }: { seat: Seat; names: Names | undefined }) {
  const [name, ...rest] = seatLabel(seat, names).split(/, (?=[A-Z][a-z]+$)/);
  return (
    <>
      <span className={styles.name}>{name}</span>
      {rest.length > 0 && (
        <span>
          <span className={styles.spoken}>, </span>
          {rest}
        </span>
      )}
    </>
  );
}

function seatClass(position: Position, active: boolean): string {
  const across = position === 'top' || position === 'bottom';
  return [styles.seat, across && styles.across, active && styles.active].filter(Boolean).join(' ');
}

function turnOf({ deal }: SeatView): Seat | null {
  const stage = deal?.stage;
  if (stage?.name === 'auction' || stage?.name === 'doubling' || stage?.name === 'playing') {
    return stage.turn;
  }
  return stage?.name === 'choosing-trump' ? stage.bidder : null;
}

/** What others should know about a person besides the game. */
function onlineNotes(seat: Seat, hasResult: boolean, online?: OnlineExtras): string[] {
  const watchers = online?.watchers?.[seat] ?? [];
  const watched = watchers.length > 0 ? [`${watchers.join(', ')} watching`] : [];
  if (online?.bots.includes(seat)) return ['Bot is playing', ...watched];
  if (online?.away.includes(seat)) return ['Away', ...watched];
  return [...(hasResult && online?.ready.includes(seat) ? ['Ready'] : []), ...watched];
}

function seatNotes(view: SeatView, seat: Seat, isTurn: boolean, wonTrick: boolean, hasClock: boolean): string[] {
  const stage = view.deal?.stage;
  if (!stage) return [];
  const notes: string[] = [];
  if (wonTrick) notes.push('Won the trick');
  if (isTurn && seat === view.seat) notes.push('Your turn');
  // A clock says it already, and leaves no room for more.
  else if (isTurn && !hasClock) notes.push('Thinking…');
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
  return notes;
}
