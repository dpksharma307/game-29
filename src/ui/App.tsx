import { useEffect, useState } from 'react';
import { GameSession } from '../match/session';
import { Table } from './Table';

export function App() {
  const [session, setSession] = useState(() => new GameSession());

  useEffect(() => {
    session.start();
    return () => {
      session.stop();
    };
  }, [session]);

  return (
    <Table
      session={session}
      onNewMatch={() => {
        setSession(new GameSession());
      }}
    />
  );
}
