import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Settings } from '../engine/settings';
import type { Saves } from '../match/saves';
import { GameSession, openSavedMatch } from '../match/session';
import { seatFromAddress } from './seats';
import { StartScreen } from './StartScreen';
import { Rules } from './Rules';
import { Table } from './Table';

/**
 * A person plays the computer from South. While developing, an address such as
 * `?seat=west` shows the table from another seat. The published game ignores it.
 */
const seat = import.meta.env.DEV ? seatFromAddress(location.search) : 'south';

interface ComputerProps {
  saves: Saves;
  /** Opens the other way to play, where there is one. */
  onFriends?: (() => void) | undefined;
}

/** Goes on with the saved match, or lets the player start one. */
export function Computer({ saves, onFriends }: ComputerProps) {
  const [{ session, damaged }, setMatch] = useState(() => openSavedMatch(saves, seat));

  useEffect(() => {
    session?.start();
    return () => {
      session?.stop();
    };
  }, [session]);

  if (!session) {
    return (
      <StartScreen
        you={seat}
        lastUsed={saves.loadSettings()}
        damaged={damaged}
        saving={saves.working}
        onFriends={onFriends}
        onStart={(settings: Settings) => {
          saves.saveSettings(settings);
          setMatch({ session: new GameSession({ seat, settings, saves }), damaged: false });
        }}
      />
    );
  }
  return (
    <ComputerTable
      session={session}
      saves={saves}
      onFriends={onFriends}
      onLeave={() => {
        session.stop();
        saves.clearMatch();
        setMatch({ session: null, damaged: false });
      }}
    />
  );
}

interface ComputerTableProps extends ComputerProps {
  session: GameSession;
  /** Ends this match, finished or not, and goes back to the start screen. */
  onLeave: () => void;
}

function ComputerTable({ session, saves, onFriends, onLeave }: ComputerTableProps) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const saving = saves.working;
  return (
    <Table
      snapshot={snapshot}
      onAct={(action) => session.act(action)}
      // Nobody plays while a panel covers the table.
      onPause={() => {
        session.stop();
      }}
      onResume={() => {
        session.start();
      }}
      rules={
        <Rules
          settings={snapshot.view.settings}
          notice={
            saving ? undefined : 'This match is not being saved, because the browser does not allow it.'
          }
          leaveText="Leave this match? Nobody wins or loses it, and you cannot come back to it."
          onLeave={onLeave}
        >
          {onFriends && saving && (
            <p>
              <button type="button" onClick={onFriends}>
                Play with friends
              </button>{' '}
              This match waits for you.
            </p>
          )}
        </Rules>
      }
      resultActions={
        snapshot.view.matchWinner ? (
          <button type="button" onClick={onLeave}>
            New match
          </button>
        ) : (
          <button type="button" onClick={session.startDeal}>
            Next deal
          </button>
        )
      }
    />
  );
}
