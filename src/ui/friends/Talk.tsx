import { useSyncExternalStore, type ReactNode, type RefObject } from "react";
import type { RoomView } from "../../match/protocol";
import type { VoiceSession, VoiceState } from "../../voice/voice";
import { Panel } from "../Panel";
import styles from "./friends.module.css";
import { talkerText, voiceProblemText } from "./texts";

interface TalkProps {
  voice: VoiceSession;
  room: RoomView;
  /** Where the button is: in a corner of the card table, or in a line with others. */
  corner: "bottomLeft" | "none";
  /** Opens the panel while the button mutes instead. */
  dialogRef: RefObject<HTMLDialogElement | null>;
}

/**
 * Talking with the others at the table. The button opens the panel until the
 * player has joined. Then it mutes, and brings back a microphone that has stopped.
 */
export function Talk({ voice, room, corner, dialogRef }: TalkProps) {
  const state = useSyncExternalStore(voice.subscribe, voice.getState);
  const { status, isMuted, problem, links, silenced } = state;
  const { members, you } = room;
  const talkers = room.talkers ?? [];
  // Spectators talk too (WATCH-4).
  const isSpectator = you === null && room.watching?.status === "watching";
  // The server offers no voice, or this visitor has no seat.
  if (
    (!room.talkers && problem !== "switched-off") ||
    (you === null && !isSpectator)
  )
    return null;
  const isOn = status === "on";
  const others = [
    ...members
      .filter(({ seat }) => seat !== you)
      .map(({ seat, name }) => ({
        key: seat,
        name,
        talker: talkers.find((other) => other.seat === seat),
      })),
    ...(room.spectators ?? [])
      .filter(({ name }) => name !== room.watching?.name)
      .map(({ id, name }) => ({
        key: id,
        name: `${name} (watching)`,
        talker: talkers.find(
          (other) => other.seat === null && other.name === name,
        ),
        silenceName: name,
      })),
  ];
  const button = buttonFor(state, talkers.length, voice);

  return (
    <>
      <Panel
        title="Talk"
        corner={corner}
        buttonText={button.text}
        onPress={button.onPress}
        isWarning={problem !== null}
        dialogRef={dialogRef}
      >
        <div className={styles.talk}>
          {problem && (
            <p className={styles.notice} role="alert">
              {voiceProblemText(problem)}
            </p>
          )}
          {isOn ? (
            <p role="status">
              {isMuted
                ? "Your microphone is muted. You still hear the others."
                : "Your microphone is on."}
            </p>
          ) : (
            <p>
              Everyone at this table who joins hears everyone else. Nothing is
              recorded. The devices connect directly, so the others’ devices can
              see your internet address.
            </p>
          )}
          <p>Please do not talk about your cards while a deal is running.</p>
          {others.length > 0 ? (
            <ul role="list" aria-label="Who is talking">
              {others.map(({ key, name: shown, talker, ...rest }) => {
                const name = "silenceName" in rest ? rest.silenceName : shown;
                const isSilenced = silenced.has(name);
                return (
                  <li key={key}>
                    <span>
                      <bdi>{shown}</bdi>:{" "}
                      {talkerText(
                        talker,
                        isOn ? links.get(talker?.id ?? "") : undefined,
                      )}
                      {isSilenced && ", silenced by you"}
                    </span>
                    {(isOn || isSilenced) && (
                      <button
                        type="button"
                        onClick={() => {
                          voice.silence(name, !isSilenced);
                        }}
                      >
                        {isSilenced ? "Hear again" : "Silence"}
                        <span className={styles.spoken}> {name}</span>
                      </button>
                    )}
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
                {isMuted ? "Unmute" : "Mute"}
              </button>
            )}
            {problem !== "switched-off" &&
              (!isOn || problem || [...links.values()].includes("failed")) && (
                <button
                  type="button"
                  aria-disabled={status === "starting"}
                  onClick={() => void voice.join()}
                >
                  {status === "starting"
                    ? "Waiting for the microphone…"
                    : isOn || problem
                      ? "Try again"
                      : "Turn on microphone"}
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
      {/* For when the panel is closed. */}
      <p className={styles.spoken} role="alert">
        {problem && voiceProblemText(problem)}
      </p>
    </>
  );
}

/** What the button says and does. Without `onPress` it opens the panel. */
function buttonFor(
  { status, isMuted, problem }: VoiceState,
  talkers: number,
  voice: VoiceSession,
): { text: ReactNode; onPress?: () => void } {
  const two = (what: string, deed: string) => (
    <>
      {what} <span className={styles.deed}>{deed}</span>
    </>
  );
  const join = () => void voice.join();
  if (problem === "stopped")
    return { text: two("Mic stopped", "Try again"), onPress: join };
  if (problem === "silent")
    return { text: two("No sound", "Try again"), onPress: join };
  if (problem === "switched-off") return { text: "Talk is off" };
  if (problem) return { text: "Talk: problem" };
  if (status === "on") {
    return {
      text: isMuted ? two("Muted", "Unmute") : two("Mic on", "Mute"),
      onPress: () => {
        voice.setMuted(!isMuted);
      },
    };
  }
  return { text: talkers > 0 ? `Talk (${String(talkers)})` : "Talk" };
}
