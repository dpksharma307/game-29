import { useSyncExternalStore } from 'react';
import { isTableId } from '../match/protocol';
import { Saves } from '../match/saves';
import { Computer } from './Computer';
import { CreateTable } from './friends/CreateTable';
import { FriendsTable } from './friends/FriendsTable';
import { TABLE_SERVER } from './friends/server';

const saves = new Saves();

/** The part of the address after "#" tells what is open, so that a link can lead to a table. */
const FRIENDS = '#friends';
const TABLE = '#table=';

const subscribe = (listener: () => void) => {
  addEventListener('hashchange', listener);
  return () => {
    removeEventListener('hashchange', listener);
  };
};

const open = (place: string) => {
  location.hash = place;
};

/** Plays with the computer, or with friends where that is available. */
export function App() {
  const place = useSyncExternalStore(subscribe, () => location.hash);
  const server = TABLE_SERVER;
  if (!server) return <Computer saves={saves} />;

  const goHome = () => {
    open('');
  };
  const table = place.startsWith(TABLE) ? place.slice(TABLE.length) : null;
  if (isTableId(table)) {
    return <FriendsTable key={table} server={server} table={table} saves={saves} onLeave={goHome} />;
  }
  if (place === FRIENDS) {
    return (
      <CreateTable
        server={server}
        saves={saves}
        onCreated={(created) => {
          // Going back from the table leads to the start, not here.
          location.replace(`${TABLE}${created}`);
        }}
        onLeave={goHome}
      />
    );
  }
  return (
    <Computer
      saves={saves}
      onFriends={() => {
        open(FRIENDS);
      }}
    />
  );
}
