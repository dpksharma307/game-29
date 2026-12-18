import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Snapshot } from "../../match/live";
import { OnlineSession, type OnlineState } from "../../match/online";
import type { Seat } from "../../engine/seats";
import type { MemberView, RoomView } from "../../match/protocol";
import type { Saves } from "../../match/saves";
import { VoiceSession } from "../../voice/voice";
import { compassName } from "../text";
import { Confirm } from "../Confirm";
import { Rules } from "../Rules";
import { Table } from "../Table";
import { seatName, type Names } from "../text";
import styles from "./friends.module.css";
import { Page } from "./Page";
import { Phrases } from "./Phrases";
import { LateArrival } from "./LateArrival";
import { Talk } from "./Talk";
import { WatchRequests } from "./WatchRequests";
import { troubleText } from "./texts";
import { WaitingRoom } from "./WaitingRoom";

interface FriendsTableProps {
  server: string;
  table: string;
  saves: Saves;
  onLeave: () => void;
}

/** A table that friends share, from the waiting room to the last result. */
export function FriendsTable({
  server,
  table,
  saves,
  onLeave,
}: FriendsTableProps) {
  const [session] = useState(
    () =>
      new OnlineSession({
        server,
        table,
        key: saves.keyFor(table),
        isHidden: () => document.visibilityState === "hidden",
      }),
  );
  const [voice] = useState(() => new VoiceSession(session));
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") session.check();
    };
    session.start();
    voice.start();
    addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      voice.stop();
      session.stop();
      removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session, voice]);

  const { connection, room, snapshot, problem } = state;
  const giveUpSeat = () => {
    session.leave();
    onLeave();
  };

  if (connection === "over" || (connection === "lost" && !room)) {
    return <TroublePage state={state} onLeave={onLeave} />;
  }
  if (room && !room.started) {
    return (
      <WaitingRoom
        room={room}
        isLost={connection === "lost"}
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
        voice={voice}
        said={state.said}
        endedBy={state.endedBy}
        onRemove={session.remove.bind(session)}
        onChangeSettings={session.changeSettings.bind(session)}
      />
    );
  }
  if (!room) {
    return (
      <Page title="29">
        <p role="status">Connecting…</p>
      </Page>
    );
  }
  if (!snapshot) {
    return (
      <LateArrival
        room={room}
        state={state}
        lastName={saves.loadName()}
        voice={voice}
        onSit={(name, seat) => {
          saves.saveName(name);
          session.sit(name, seat);
        }}
        onAskToWatch={(name) => {
          saves.saveName(name);
          session.askToWatch(name);
        }}
        onWatch={(seat) => {
          session.watch(seat);
        }}
        onLeave={giveUpSeat}
      />
    );
  }
  return (
    <OnlineTable
      session={session}
      state={state}
      room={room}
      snapshot={snapshot}
      saves={saves}
      onGiveUpSeat={giveUpSeat}
      voice={voice}
    />
  );
}

function TroublePage({
  state,
  onLeave,
}: {
  state: OnlineState;
  onLeave: () => void;
}) {
  const { connection, trouble } = state;
  return (
    <Page title="29">
      <p role="alert">{troubleText(trouble ?? "unreachable")}</p>
      {connection === "lost" && <p role="status">Trying again…</p>}
      {trouble === "replaced" && (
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
  onGiveUpSeat: () => void;
  voice: VoiceSession;
}

function OnlineTable(props: OnlineTableProps) {
  const { session, state, room, snapshot, saves, onGiveUpSeat, voice } = props;
  const { status, speaking } = useSyncExternalStore(
    voice.subscribe,
    voice.getState,
  );
  const talkPanel = useRef<HTMLDialogElement>(null);
  const [hidesOthers, setHidesOthers] = useState(() =>
    saves.loadHidesMessages(),
  );
  const { view } = snapshot;
  const names: Names = Object.fromEntries(
    room.members.map(({ seat, name }) => [seat, name]),
  );
  const isOver = view.matchWinner !== null;
  const seatsWhere = (test: (member: MemberView) => boolean) =>
    room.members.filter(test).map(({ seat }) => seat);
  const bots = isOver ? [] : seatsWhere(({ bot }) => bot);
  const spectators = room.spectators ?? [];
  const watchers: Partial<Record<Seat, string[]>> = {};
  for (const { name, seat } of spectators)
    if (seat) (watchers[seat] ??= []).push(name);
  // A spectator sees the seat they watch, and cannot act (WATCH-2).
  const watching = room.you === null ? room.watching : undefined;
  const watchBar = watching && (
    <WatchBar
      room={room}
      seat={view.seat}
      onWatch={(seat) => {
        session.watch(seat);
      }}
      onTake={() => {
        session.sit(watching.name, view.seat);
      }}
      onStop={() => {
        session.leave();
      }}
    />
  );
  const playOn = (
    <PlayOn
      onPlayOn={() => {
        session.resume();
      }}
    />
  );

  return (
    <>
      {room.asking && room.host === view.seat && room.you !== null && (
        <WatchRequests
          asking={room.asking}
          onAnswer={session.answerWatch.bind(session)}
        />
      )}
      <Table
        snapshot={snapshot}
        onAct={(action) => {
          if (!watching) session.act(action);
          return null;
        }}
        rules={
          <Rules
            settings={view.settings}
            leaveText={
              watching
                ? "Stop watching? You would have to ask the host again."
                : "Leave this table? A bot plays for you until you come back. The link brings you back to your seat."
            }
            onLeave={
              watching
                ? () => {
                    session.leave();
                  }
                : onGiveUpSeat
            }
          >
            <p>
              You have {view.settings.turnTime} seconds for each turn while
              others are waiting. Then a bot plays that turn, and in the auction
              it passes. After two missed turns in a row, or 60 seconds without
              a connection, a bot plays until you are back. The next deal starts
              when everyone is ready, or after 15 seconds.
            </p>
            {room.host === view.seat && room.you !== null && (
              <>
                <h3>You are the host</h3>
                <Confirm
                  text="End match for everyone"
                  question={`Back to the waiting room with everyone?${isOver ? "" : " This match then counts for nobody."}`}
                  yes="Yes, end it"
                  no="No, play on"
                  onYes={() => {
                    session.endMatch();
                  }}
                />
                {room.members
                  .filter(({ seat }) => seat !== view.seat)
                  .map(({ seat, name }) => (
                    <Confirm
                      key={seat}
                      text={`Remove ${name}`}
                      question={`Remove ${name} from this table for good? A bot plays on.`}
                      yes="Yes, remove"
                      no="No"
                      onYes={() => {
                        session.remove(seat);
                      }}
                    />
                  ))}
                {spectators.map(({ id, name }) => (
                  <Confirm
                    key={id}
                    text={`Send ${name} away`}
                    question={`Stop ${name} from watching, for good?`}
                    yes="Yes, send away"
                    no="No"
                    onYes={() => {
                      session.sendAway(id);
                    }}
                  />
                ))}
              </>
            )}
          </Rules>
        }
        resultActions={
          watchBar ? (
            watchBar
          ) : isOver ? (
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
                  {room.host
                    ? seatName(room.host, { seat: view.seat, names })
                    : "The host"}{" "}
                  can start another match.
                </p>
              )}
              <button type="button" onClick={onGiveUpSeat}>
                Leave table
              </button>
            </div>
          ) : bots.includes(view.seat) ? (
            playOn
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
          away: seatsWhere(({ away }) => away),
          bots,
          ready: state.ready,
          clock: state.clock,
          isTimeUp: state.isTimeUp,
          playOn,
          said: state.said.filter(
            ({ seat, phrase }) =>
              !hidesOthers ||
              seat === view.seat ||
              phrase === "joined-talk" ||
              phrase === "left-talk",
          ),
          refusal: state.refusal,
          isLost: state.connection !== "open",
          speaking,
          watchers,
          ...(watchBar && { watching: watchBar }),
          talk: (
            <Talk
              voice={voice}
              room={room}
              corner="bottomLeft"
              dialogRef={talkPanel}
            />
          ),
          phrases: watching ? null : (
            <Phrases
              hidesOthers={hidesOthers}
              onHideOthers={(hides) => {
                saves.saveHidesMessages(hides);
                setHidesOthers(hides);
              }}
              onSay={(phrase) => {
                session.say(phrase);
              }}
              onTalkers={
                status === "on" ? () => talkPanel.current?.showModal() : null
              }
            />
          ),
        }}
      />
    </>
  );
}

interface WatchBarProps {
  room: RoomView;
  /** The seat being watched. */
  seat: Seat;
  onWatch: (seat: Seat) => void;
  onTake: () => void;
  onStop: () => void;
}

/** What a spectator can do: watch another player, take a seat a bot plays, or stop (WATCH-2, WATCH-6). */
function WatchBar({ room, seat, onWatch, onTake, onStop }: WatchBarProps) {
  const nameAt = (other: Seat) =>
    room.members.find((member) => member.seat === other)?.name ?? "Bot";
  const member = room.members.find((other) => other.seat === seat);
  const isBotPlaying = !member || (member.bot && !member.waits);
  return (
    <div className={styles.watchBar}>
      <p>
        You are watching <bdi>{nameAt(seat)}</bdi>.
      </p>
      <label>
        <span className={styles.spoken}>Watch </span>
        <select
          value={seat}
          onChange={(event) => {
            onWatch(event.target.value as Seat);
          }}
        >
          {(["south", "west", "north", "east"] as const).map((other) => (
            <option key={other} value={other}>
              {nameAt(other)}, {compassName(other)}
            </option>
          ))}
        </select>
      </label>
      {isBotPlaying && (
        <button type="button" onClick={onTake}>
          Take this seat
        </button>
      )}
      <button type="button" className={styles.quiet} onClick={onStop}>
        Stop watching
      </button>
    </div>
  );
}

/** For a player whose seat a bot has taken over while they were there (TIME-4). */
function PlayOn({ onPlayOn }: { onPlayOn: () => void }) {
  return (
    <div className={styles.end}>
      <p>A bot is playing for you.</p>
      <button type="button" onClick={onPlayOn}>
        Play on
      </button>
    </div>
  );
}

/** Stays in place once it is used, so that keyboard focus does too. */
function ReadyButton({
  isReady,
  onReady,
}: {
  isReady: boolean;
  onReady: () => void;
}) {
  return (
    <button
      type="button"
      aria-disabled={isReady}
      onClick={() => {
        if (!isReady) onReady();
      }}
    >
      {isReady ? "Waiting for the others…" : "Ready"}
    </button>
  );
}
