import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Snapshot } from '../../match/live';
import { OnlineSession, type OnlineState } from '../../match/online';
import type { MemberView, RoomView } from '../../match/protocol';
import type { Saves } from '../../match/saves';
import { VoiceSession } from '../../voice/voice';
import { Confirm } from '../Confirm';
import { Rules } from '../Rules';
import { Table } from '../Table';
import { seatName, type Names } from '../text';
import styles from './friends.module.css';
import { Page } from './Page';
import { Phrases } from './Phrases';
import { Talk } from './Talk';
import { troubleText } from './texts';
import { WaitingRoom } from './WaitingRoom';

interface FriendsTableProps {
  server: string;
  table: string;
  saves: Saves;
  onLeave: () => void;
}

/** A table that friends share, from the waiting room to the last result. */
export function FriendsTable({ server, table, saves, onLeave }: FriendsTableProps) {
  const [session] = useState(
    () =>
      new OnlineSession({
        server,
        table,
        key: saves.keyFor(table),
        isHidden: () => document.visibilityState === 'hidden',
      }),
  );
  const [voice] = useState(() => new VoiceSession(session));
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') session.check();
    };
    session.start();
    voice.start();
    addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      voice.stop();
      session.stop();
      removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session, voice]);

  const { connection, room, snapshot, problem } = state;
  const giveUpSeat = () => {
    session.leave();
    onLeave();
  };

  if (connection === 'over' || (connection === 'lost' && !room)) {
    return <TroublePage state={state} onLeave={onLeave} />;
  }
  if (room && !room.started) {
    return (
      <WaitingRoom
        room={room}
        isLost={connection === 'lost'}
        problem={problem}
        lastName={saves.loadName()}
        onSit={(name, seat) => {
          saves.saveName(name);
          session.sit(name, seat);
        }}
        onStart={() => {
          session.startMatch();
        }}
        onLeave={giveUpSeat}
        voice={voice}
        said={state.said}
        endedBy={state.endedBy}
        onRemove={session.remove.bind(session)}
        onChangeSettings={session.changeSettings.bind(session)}
      />
    );
  }
  if (!room || !snapshot) {
    return (
      <Page title="29">
        <p role="status">Connecting…</p>
      </Page>
    );
  }
  return (
    <OnlineTable
      session={session}
      state={state}
      room={room}
      snapshot={snapshot}
      saves={saves}
      onGiveUpSeat={giveUpSeat}
      voice={voice}
    />
  );
}

function TroublePage({ state, onLeave }: { state: OnlineState; onLeave: () => void }) {
  const { connection, trouble } = state;
  return (
    <Page title="29">
      <p role="alert">{troubleText(trouble ?? 'unreachable')}</p>
      {connection === 'lost' && <p role="status">Trying again…</p>}
      {trouble === 'replaced' && (
        <button
          type="button"
          onClick={() => {
            location.reload();
          }}
        >
          Play in this window
        </button>
      )}
      <button type="button" onClick={onLeave}>
        Play with computer
      </button>
    </Page>
  );
}

interface OnlineTableProps {
  session: OnlineSession;
  state: OnlineState;
  room: RoomView;
  snapshot: Snapshot;
  saves: Saves;
  onGiveUpSeat: () => void;
  voice: VoiceSession;
}

function OnlineTable(props: OnlineTableProps) {
  const { session, state, room, snapshot, saves, onGiveUpSeat, voice } = props;
  const { status, speaking } = useSyncExternalStore(voice.subscribe, voice.getState);
  const talkPanel = useRef<HTMLDialogElement>(null);
  const [hidesOthers, setHidesOthers] = useState(() => saves.loadHidesMessages());
  const { view } = snapshot;
  const names: Names = Object.fromEntries(room.members.map(({ seat, name }) => [seat, name]));
  const isOver = view.matchWinner !== null;
  const seatsWhere = (test: (member: MemberView) => boolean) => room.members.filter(test).map(({ seat }) => seat);
  const bots = isOver ? [] : seatsWhere(({ bot }) => bot);
  const playOn = (
    <PlayOn
      onPlayOn={() => {
        session.resume();
      }}
    />
  );

  return (
    <Table
      snapshot={snapshot}
      onAct={(action) => {
        session.act(action);
        return null;
      }}
      rules={
        <Rules
          settings={view.settings}
          leaveText="Leave this table? A bot plays for you until you come back. The link brings you back to your seat."
          onLeave={onGiveUpSeat}
        >
          <p>
            You have {view.settings.turnTime} seconds for each turn while others are waiting. Then a bot plays
            that turn, and in the auction it passes. After two missed turns in a row, or 60 seconds
            without a connection, a bot plays until you are back. The next deal starts when everyone
            is ready, or after 15 seconds.
          </p>
          {room.host === view.seat && (
            <>
              <h3>You are the host</h3>
              <Confirm
                text="End match for everyone"
                question={`Back to the waiting room with everyone?${isOver ? '' : ' This match then counts for nobody.'}`}
                yes="Yes, end it"
                no="No, play on"
                onYes={() => {
                  session.endMatch();
                }}
              />
              {room.members
                .filter(({ seat }) => seat !== view.seat)
                .map(({ seat, name }) => (
                  <Confirm
                    key={seat}
                    text={`Remove ${name}`}
                    question={`Remove ${name} from this table for good? A bot plays on.`}
                    yes="Yes, remove"
                    no="No"
                    onYes={() => {
                      session.remove(seat);
                    }}
                  />
                ))}
            </>
          )}
        </Rules>
      }
      resultActions={
        isOver ? (
          <div className={styles.end}>
            {room.host === view.seat ? (
              <button
                type="button"
                onClick={() => {
                  session.startMatch();
                }}
              >
                Play again
              </button>
            ) : (
              <p>
                {room.host ? seatName(room.host, { seat: view.seat, names }) : 'The host'} can start
                another match.
              </p>
            )}
            <button type="button" onClick={onGiveUpSeat}>
              Leave table
            </button>
          </div>
        ) : bots.includes(view.seat) ? (
          playOn
        ) : (
          <ReadyButton
            isReady={state.ready.includes(view.seat)}
            onReady={() => {
              session.ready();
            }}
          />
        )
      }
      online={{
        names,
        away: seatsWhere(({ away }) => away),
        bots,
        ready: state.ready,
        clock: state.clock,
        isTimeUp: state.isTimeUp,
        playOn,
        said: state.said.filter(
          ({ seat, phrase }) =>
            !hidesOthers || seat === view.seat || phrase === 'joined-talk' || phrase === 'left-talk',
        ),
        refusal: state.refusal,
        isLost: state.connection !== 'open',
        speaking,
        talk: <Talk voice={voice} room={room} corner="bottomLeft" dialogRef={talkPanel} />,
        phrases: (
          <Phrases
            hidesOthers={hidesOthers}
            onHideOthers={(hides) => {
              saves.saveHidesMessages(hides);
              setHidesOthers(hides);
            }}
            onSay={(phrase) => {
              session.say(phrase);
            }}
            onTalkers={status === 'on' ? () => talkPanel.current?.showModal() : null}
          />
        ),
      }}
    />
  );
}

/** For a player whose seat a bot has taken over while they were there (TIME-4). */
function PlayOn({ onPlayOn }: { onPlayOn: () => void }) {
  return (
    <div className={styles.end}>
      <p>A bot is playing for you.</p>
      <button type="button" onClick={onPlayOn}>
        Play on
      </button>
    </div>
  );
}

/** Stays in place once it is used, so that keyboard focus does too. */
function ReadyButton({ isReady, onReady }: { isReady: boolean; onReady: () => void }) {
  return (
    <button
      type="button"
      aria-disabled={isReady}
      onClick={() => {
        if (!isReady) onReady();
      }}
    >
      {isReady ? 'Waiting for the others…' : 'Ready'}
    </button>
  );
}
