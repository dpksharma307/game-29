import type { Seat } from '../engine/seats';
import type { SeatView } from '../engine/view';
import styles from './Scoreboard.module.css';
import { SEAT_NAMES, TEAM_NAMES } from './text';

const signed = (points: number) => (points > 0 ? `+${String(points)}` : String(points));

const bidText = (bid: number, seat: Seat) =>
  `${String(bid)} by ${seat === 'south' ? 'you' : SEAT_NAMES[seat]}`;

/** The match score and the facts of the current deal. */
export function Scoreboard({ view }: { view: SeatView }) {
  const stage = view.deal?.stage;
  const inPlay = stage?.name === 'playing' || stage?.name === 'finished' ? stage : null;

  let bid = 'None yet';
  if (stage?.name === 'auction') {
    if (stage.highest) bid = bidText(stage.highest.bid, stage.highest.seat);
  } else if (stage) {
    bid = bidText(stage.bid, stage.bidder);
  }

  let trump = 'None yet';
  if (inPlay) {
    if (inPlay.trumpRevealed) trump = `${inPlay.trump ?? ''} revealed`;
    else trump = inPlay.trump ? `${inPlay.trump} (secret)` : 'Hidden';
  }

  return (
    <div className={styles.board}>
      <table className={styles.scores}>
        <thead>
          <tr>
            <th scope="col">Team</th>
            <th scope="col">Points</th>
            <th scope="col">Match</th>
          </tr>
        </thead>
        <tbody>
          {(['south-north', 'east-west'] as const).map((team) => (
            <tr key={team}>
              <th scope="row">{TEAM_NAMES[team]}</th>
              <td>{inPlay ? inPlay.points[team] : 0}</td>
              <td>{signed(view.gamePoints[team])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className={styles.facts}>
        <div>
          <dt>Bid</dt>
          <dd>{bid}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>{inPlay ? inPlay.target : '–'}</dd>
        </div>
        <div>
          <dt>Trump</dt>
          <dd>{trump}</dd>
        </div>
      </dl>
    </div>
  );
}
