import { useRef, useState } from "react";
import type { Seat, Team } from "../../engine/seats";
import type { OnlineState } from "../../match/online";
import type { RoomView } from "../../match/protocol";
import type { VoiceSession } from "../../voice/voice";
import { membersOf } from "../seats";
import { compassName } from "../text";
import styles from "./friends.module.css";
import { NameField } from "./NameField";
import { Page } from "./Page";
import { Talk } from "./Talk";
import { problemText, watchProblemText } from "./texts";

interface LateArrivalProps {
  room: RoomView;
  state: OnlineState;
  lastName: string;
  voice: VoiceSession;
  onSit: (name: string, seat: Seat) => void;
  onAskToWatch: (name: string) => void;
  onWatch: (seat: Seat) => void;
  onLeave: () => void;
}

/** For someone who sees no cards during a match: they can take a bot's seat, ask to watch, or wait for their deal. */
export function LateArrival(props: LateArrivalProps) {
  const {
    room,
    state,
    lastName,
    voice,
    onSit,
    onAskToWatch,
    onWatch,
    onLeave,
  } = props;
  const { you, members, watching, gamePoints } = room;
  const [name, setName] = useState(lastName);
  const talkPanel = useRef<HTMLDialogElement>(null);
  const memberAt = (seat: Seat) =>
    members.find((member) => member.seat === seat);
  const hostName =
    members.find(({ seat }) => seat === room.host)?.name ?? "The host";
  const isBotPlaying = (seat: Seat) => {
    const member = memberAt(seat);
    return !member || (member.bot && !member.waits);
  };
  const score = gamePoints && (
    <p className={styles.rules}>
      {TEAMS_IN_ORDER.map(
        (team) =>
          `${membersOf(team).map(compassName).join(" and ")} ${signed(gamePoints[team])}`,
      ).join(" · ")}
    </p>
  );
  const own = you === null ? undefined : memberAt(you);

  if (own && !own.waits) {
    return (
      <Page title="29">
        <p role="status">Connecting…</p>
      </Page>
    );
  }
  if (own) {
    return (
      <Page title="The match is on">
        {score}
        <p role="status">
          You play {compassName(own.seat)} from the next deal. A bot finishes
          this one.
        </p>
        <div className={styles.ways}>
          <Talk voice={voice} room={room} corner="none" dialogRef={talkPanel} />
          <button type="button" className={styles.quiet} onClick={onLeave}>
            Leave
          </button>
        </div>
      </Page>
    );
  }
  if (watching?.status === "asking") {
    return (
      <Page title="The match is on">
        {score}
        <p role="status">
          Waiting for <bdi>{hostName}</bdi> to let you watch…
        </p>
        <button type="button" className={styles.quiet} onClick={onLeave}>
          Leave
        </button>
      </Page>
    );
  }
  if (watching?.status === "watching") {
    return (
      <Page title="Whom do you watch?">
        {score}
        <ul role="list" className={styles.choices}>
          {(["south", "west", "north", "east"] as const).map((seat) => (
            <li key={seat}>
              <button
                type="button"
                onClick={() => {
                  onWatch(seat);
                }}
              >
                {watching.seat === seat ? "Connecting… " : ""}
                <bdi>{memberAt(seat)?.name ?? "Bot"}</bdi>, {compassName(seat)}
              </button>
            </li>
          ))}
        </ul>
        <p>You see what they see, but cannot play.</p>
      </Page>
    );
  }
  const taken = state.seatTaken;
  const problem = state.problem
    ? problemText(state.problem)
    : state.watchProblem
      ? watchProblemText(state.watchProblem)
      : null;
  return (
    <Page title="The match is on">
      {score}
      {taken && (
        <p className={styles.notice} role="status">
          <bdi>{taken.name}</bdi> has taken your seat, {compassName(taken.seat)}
          .
        </p>
      )}
      {problem && (
        <p className={styles.notice} role="alert">
          {problem}
        </p>
      )}
      <NameField name={name} onChange={setName} />
      <div className={styles.teams}>
        {TEAMS_IN_ORDER.map((team) => (
          <section
            key={team}
            aria-label={membersOf(team).map(compassName).join(" and ")}
          >
            <h2>Partners</h2>
            <ul role="list">
              {membersOf(team).map((seat) => {
                const member = memberAt(seat);
                return (
                  <li key={seat}>
                    <span>{compassName(seat)}</span>
                    {isBotPlaying(seat) ? (
                      <button
                        type="button"
                        aria-label={`Take this seat, ${compassName(seat)}`}
                        onClick={() => {
                          onSit(name, seat);
                        }}
                      >
                        Take this seat
                      </button>
                    ) : (
                      <strong>
                        <bdi>{member?.name}</bdi>
                      </strong>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p>A bot plays a free seat until the next deal.</p>
      <div className={styles.ways}>
        <button
          type="button"
          onClick={() => {
            onAskToWatch(name);
          }}
        >
          Ask to watch
        </button>
        <button type="button" className={styles.quiet} onClick={onLeave}>
          Leave
        </button>
      </div>
    </Page>
  );
}

const TEAMS_IN_ORDER: readonly Team[] = ["south-north", "east-west"];

const signed = (points: number) =>
  points > 0 ? `+${String(points)}` : String(points);
