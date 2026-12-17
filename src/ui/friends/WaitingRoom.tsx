import { useRef, useState, useSyncExternalStore } from 'react';
import type { Seat, Team } from '../../engine/seats';
import type { Said } from '../../match/online';
import type { RoomView, SeatProblem } from '../../match/protocol';
import type { VoiceSession } from '../../voice/voice';
import { Speaking } from '../Speaking';
import { membersOf } from '../seats';
import { compassName, saidInWords, type Names } from '../text';
import styles from './friends.module.css';
import { NameField } from './NameField';
import { Page } from './Page';
import { ShareLink } from './ShareLink';
import { Stored } from './Stored';
import { Talk } from './Talk';
import { problemText, settingsText } from './texts';

interface WaitingRoomProps {
  room: RoomView;
  isLost: boolean;
  problem: SeatProblem | null;
  /** The name used last on this device. */
  lastName: string;
  onSit: (name: string, seat: Seat) => void;
  onStart: () => void;
  onLeave: () => void;
  voice: VoiceSession;
  /** Who has just joined or left the conversation. */
  said: readonly Said[];
}

const TEAMS: readonly Team[] = ['south-north', 'east-west'];

/** Who sits where, until the host starts the match. */
export function WaitingRoom(props: WaitingRoomProps) {
  const { room, isLost, problem, lastName, onSit, onStart, onLeave, voice, said } = props;
  const { you, host, members, settings } = room;
  const { status, speaking } = useSyncExternalStore(voice.subscribe, voice.getState);
  const talkPanel = useRef<HTMLDialogElement>(null);
  const names: Names = Object.fromEntries(members.map((member) => [member.seat, member.name]));
  const [name, setName] = useState(lastName);
  const [isReading, setIsReading] = useState(false);
  const own = members.find(({ seat }) => seat === you);
  const hostName = members.find(({ seat }) => seat === host)?.name;
  const bots = 4 - members.length;
  const away = members.filter((member) => member.away);

  if (isReading) {
    return (
      <Stored
        onBack={() => {
          setIsReading(false);
        }}
      />
    );
  }
  return (
    <Page title="Your table">
      <ShareLink />
      <p className={styles.rules}>{settingsText(settings)}</p>
      {isLost && (
        <p className={styles.notice} role="alert">
          The connection is lost. Connecting again…
        </p>
      )}
      {problem && (
        <p className={styles.notice} role="alert">
          {problemText(problem)}
        </p>
      )}
      {!own &&
        (bots > 0 ? (
          <NameField name={name} onChange={setName} />
        ) : (
          <p className={styles.notice}>All four seats are taken.</p>
        ))}
      <div className={styles.teams}>
        {TEAMS.map((team) => (
          <section key={team} aria-label={membersOf(team).map(compassName).join(' and ')}>
            <h2>Partners</h2>
            <ul role="list">
              {membersOf(team).map((seat) => {
                const member = members.find((other) => other.seat === seat);
                return (
                  <li key={seat} data-own={seat === you}>
                    {speaking.has(seat) && <Speaking />}
                    <span>{compassName(seat)}</span>
                    {member ? (
                      <strong>
                        <bdi>{member.name}</bdi>
                        {seat === you && ' (you)'}
                        {member.away && ' (away)'}
                      </strong>
                    ) : (
                      <button
                        type="button"
                        aria-label={`${own ? 'Move' : 'Sit'} here, ${compassName(seat)}`}
                        onClick={() => {
                          onSit(own?.name ?? name, seat);
                        }}
                      >
                        {own ? 'Move here' : 'Sit here'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {own && (
        <p role="status">
          {you === host ? (
            bots > 0 ? (
              `Share the link with your friends. ${bots === 1 ? 'A bot takes the empty seat' : 'Bots take the empty seats'}.`
            ) : (
              'Everyone is here.'
            )
          ) : (
            <>
              Waiting for <bdi>{hostName}</bdi> to start.
            </>
          )}
          {away.length > 0 && ' Whoever stays away for 60 seconds is replaced by a bot until they return.'}
        </p>
      )}
      {you && <p role="status">{said.map((one) => saidInWords(one, { seat: you, names })).join(' ')}</p>}
      {own && you === host && (
        <button type="button" onClick={onStart}>
          {bots > 0 ? `Start with ${String(bots)} ${bots === 1 ? 'bot' : 'bots'}` : 'Start match'}
        </button>
      )}
      <div className={styles.ways}>
        <button type="button" className={styles.quiet} onClick={onLeave}>
          Leave
        </button>
        <Talk voice={voice} room={room} corner="none" dialogRef={talkPanel} />
        {status === 'on' && (
          <button type="button" className={styles.quiet} onClick={() => talkPanel.current?.showModal()}>
            Who is talking
          </button>
        )}
        <button
          type="button"
          className={styles.quiet}
          onClick={() => {
            setIsReading(true);
          }}
        >
          What is stored?
        </button>
      </div>
    </Page>
  );
}
