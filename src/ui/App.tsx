import { useEffect, useState } from 'react';
import type { Settings } from '../engine/settings';
import { Saves } from '../match/saves';
import { GameSession, openSavedMatch } from '../match/session';
import { seatFromAddress } from './seats';
import { StartScreen } from './StartScreen';
import { Table } from './Table';

const saves = new Saves();

/**
 * A person plays the computer from South. While developing, an address such as
 * `?seat=west` shows the table from another seat. The published game ignores it.
 */
const seat = import.meta.env.DEV ? seatFromAddress(location.search) : 'south';

/** Goes on with the saved match, or lets the player start one. */
export function App() {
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
        onStart={(settings: Settings) => {
          saves.saveSettings(settings);
          setMatch({ session: new GameSession({ seat, settings, saves }), damaged: false });
        }}
      />
    );
  }
  return (
    <Table
      session={session}
      isSaving={() => saves.working}
      onLeave={() => {
        session.stop();
        saves.clearMatch();
        setMatch({ session: null, damaged: false });
      }}
    />
  );
}
