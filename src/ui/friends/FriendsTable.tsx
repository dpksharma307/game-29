import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Snapshot } from '../../match/live';
import { OnlineSession, type OnlineState } from '../../match/online';
import type { RoomView } from '../../match/protocol';
import type { Saves } from '../../match/saves';
import { Rules } from '../Rules';
import { Table } from '../Table';
import { seatName, type Names } from '../text';
import styles from './friends.module.css';
import { Page } from './Page';
import { Phrases } from './Phrases';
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
  const [session] = useState(() => new OnlineSession({ server, table, key: saves.keyFor(table) }));
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') session.check();
    };
    session.start();
    addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      session.stop();
      removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session]);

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
      onLeave={onLeave}
      onGiveUpSeat={giveUpSeat}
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
  onLeave: () => void;
  onGiveUpSeat: () => void;
}

function OnlineTable(props: OnlineTableProps) {
  const { session, state, room, snapshot, saves, onLeave, onGiveUpSeat } = props;
  const [hidesOthers, setHidesOthers] = useState(() => saves.loadHidesMessages());
  const { view } = snapshot;
  const names: Names = Object.fromEntries(room.members.map(({ seat, name }) => [seat, name]));
  const isOver = view.matchWinner !== null;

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
          leaveText="Leave this table? The others will wait for you. The link brings you back to your seat."
          onLeave={onLeave}
        >
          <p>The next deal starts when everyone is ready, or after 15 seconds.</p>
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
        away: room.members.filter((member) => member.away).map(({ seat }) => seat),
        ready: state.ready,
        said: state.said.filter(({ seat }) => !hidesOthers || seat === view.seat),
        refusal: state.refusal,
        isLost: state.connection !== 'open',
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
          />
        ),
      }}
    />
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
