import { useEffect, useRef } from "react";
import type { RoomView } from "../../match/protocol";
import panel from "../Panel.module.css";
import styles from "./friends.module.css";

interface WatchRequestsProps {
  asking: NonNullable<RoomView["asking"]>;
  onAnswer: (id: string, yes: boolean) => void;
}

/** Asks the host about each person who wants to watch, one at a time (WATCH-1). */
export function WatchRequests({ asking, onAnswer }: WatchRequestsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [first] = asking;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (first && !element.open) element.showModal();
    if (!first && element.open) element.close();
  }, [first]);

  return (
    <dialog
      ref={dialog}
      className={panel.dialog}
      aria-labelledby="watch-question"
      role="alertdialog"
    >
      {first && (
        <div className={styles.talk}>
          <h2 id="watch-question">
            <bdi>{first.name}</bdi> wants to watch
          </h2>
          <p>
            They would see the cards of the player they choose, and may talk.
            Everyone sees whom they watch.
          </p>
          <div className={styles.end}>
            <button
              type="button"
              onClick={() => {
                onAnswer(first.id, true);
              }}
            >
              Yes, let <bdi>{first.name}</bdi> watch
            </button>
            <button
              type="button"
              onClick={() => {
                onAnswer(first.id, false);
              }}
            >
              No
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
