import { useSyncExternalStore } from 'react';
import type { RoomView } from '../../match/protocol';
import type { VoiceSession } from '../../voice/voice';
import { Panel } from '../Panel';
import styles from './friends.module.css';
import { talkerText, voiceProblemText } from './texts';

interface TalkProps {
  voice: VoiceSession;
  room: RoomView;
  /** Where the button is: in a corner of the card table, or in a line with others. */
  corner: 'bottomLeft' | 'none';
}

/** Talking with the others at the table. The microphone is used only after "Turn on microphone". */
export function Talk({ voice, room, corner }: TalkProps) {
  const { status, isMuted, problem, links } = useSyncExternalStore(voice.subscribe, voice.getState);
  const { talkers, members, you } = room;
  // The server offers no voice, or this visitor has no seat.
  if (!talkers || you === null) return null;
  const isOn = status === 'on';
  const others = members.filter(({ seat }) => seat !== you);

  return (
    <Panel
      title="Talk"
      corner={corner}
      buttonText={problem ? 'Talk: problem' : isOn ? (isMuted ? 'Muted' : 'Talking') : talkers.length > 0 ? `Talk (${String(talkers.length)})` : 'Talk'}
    >
      <div className={styles.talk}>
        {problem && (
          <p className={styles.notice} role="alert">
            {voiceProblemText(problem)}
          </p>
        )}
        {isOn ? (
          <p role="status">
            {isMuted ? 'Your microphone is muted. You still hear the others.' : 'Your microphone is on.'}
          </p>
        ) : (
          <p>
            Everyone at this table who joins hears everyone else. Nothing is recorded. The devices
            connect directly, so the others’ devices can see your internet address.
          </p>
        )}
        {others.length > 0 ? (
          <ul role="list" aria-label="Who is talking">
            {others.map(({ seat, name }) => {
              const talker = talkers.find((other) => other.seat === seat);
              return (
                <li key={seat}>
                  <bdi>{name}</bdi>: {talkerText(talker, isOn ? links.get(talker?.id ?? '') : undefined)}
                </li>
              );
            })}
          </ul>
        ) : (
          <p>Nobody else is here yet.</p>
        )}
        <div className={styles.end}>
          {isOn && (
            <button
              type="button"
              onClick={() => {
                voice.setMuted(!isMuted);
              }}
            >
              {isMuted ? 'Unmute' : 'Mute'}
            </button>
          )}
          {(!isOn || problem || [...links.values()].includes('failed')) && (
            <button
              type="button"
              aria-disabled={status === 'starting'}
              onClick={() => void voice.join()}
            >
              {status === 'starting'
                ? 'Waiting for the microphone…'
                : isOn || problem
                  ? 'Try again'
                  : 'Turn on microphone'}
            </button>
          )}
          {isOn && (
            <button
              type="button"
              onClick={() => {
                voice.leave();
              }}
            >
              Leave the conversation
            </button>
          )}
        </div>
      </div>
    </Panel>
  );
}
