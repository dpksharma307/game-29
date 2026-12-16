import { useEffect, useState } from 'react';
import type { Settings } from '../engine/settings';
import { Saves } from '../match/saves';
import { GameSession, openSavedMatch } from '../match/session';
import { StartScreen } from './StartScreen';
import { Table } from './Table';

const saves = new Saves();

/** Goes on with the saved match, or lets the player start one. */
export function App() {
  const [{ session, damaged }, setMatch] = useState(() => openSavedMatch(saves));

  useEffect(() => {
    session?.start();
    return () => {
      session?.stop();
    };
  }, [session]);

  if (!session) {
    return (
      <StartScreen
        lastUsed={saves.loadSettings()}
        damaged={damaged}
        saving={saves.working}
        onStart={(settings: Settings) => {
          saves.saveSettings(settings);
          setMatch({ session: new GameSession({ settings, saves }), damaged: false });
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
