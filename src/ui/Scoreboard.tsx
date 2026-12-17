import type { Seat, Team } from '../engine/seats';
import type { SeatView } from '../engine/view';
import styles from './Scoreboard.module.css';
import { membersOf, teamsFrom } from './seats';
import { sixesFor } from './sixes';
import { isRed, seatName, teamName, trumpText, type Viewer } from './text';

const signed = (points: number) => (points > 0 ? `+${String(points)}` : String(points));

const bidText = (bid: number, seat: Seat, you: Viewer) =>
  `${String(bid)} by ${seat === you.seat ? 'you' : seatName(seat, you)}`;

/** After a pair, the old target is shown too. */
const targetText = (target: number, bid: number) =>
  target === bid ? String(target) : `${String(target)} (was ${String(bid)})`;

interface SixesProps {
  team: Team;
  gamePoints: number;
  matchLength: number;
}

/**
 * The red and the black six of a team, with one symbol uncovered for each game point.
 * A match to 3 does not use the last three symbols (MATCH-5).
 */
function Sixes({ team, gamePoints, matchLength }: SixesProps) {
  return (
    <span className={styles.sixes} aria-hidden="true">
      {sixesFor(team, gamePoints).map(({ suit, uncovered }) => (
        <span key={suit} className={styles.six} data-six={suit} data-red={isRed(suit)}>
          {[1, 2, 3, 4, 5, 6].map((place) => (
            <span
              key={place}
              data-uncovered={place <= uncovered}
              data-unused={place > matchLength}
            >
              {place > matchLength ? '×' : place <= uncovered ? suit : ''}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/** Names need a line each. Seats, as in a match against the computer, fit on one. */
function TeamName({ team, you }: { team: Team; you: Viewer }) {
  const name = teamName(team, you);
  if (!you.names) return name;
  const [first, second] = membersOf(team);
  const [one, other] = second === you.seat ? [second, first] : [first, second];
  return (
    <>
      <span className={styles.member}>{seatName(one, you)} </span>
      <span className={styles.member}>and {seatName(other, you)}</span>
    </>
  );
}

interface ScoreboardProps {
  view: SeatView;
  you: Viewer;
  revealing: boolean;
}

/** The match score, with the player's own team first, and the facts of the current deal. */
export function Scoreboard({ view, you, revealing }: ScoreboardProps) {
  const stage = view.deal?.stage;
  const inPlay = stage?.name === 'playing' || stage?.name === 'finished' ? stage : null;

  let bid = 'None yet';
  if (stage?.name === 'auction') {
    if (stage.highest) bid = bidText(stage.highest.bid, stage.highest.seat, you);
  } else if (stage) {
    bid = bidText(stage.bid, stage.bidder, you);
  }

  const stakes = stage && 'stakes' in stage ? stage.stakes : 1;

  let trump = 'None yet';
  if (stage?.name === 'doubling') {
    trump = stage.trump ? `${trumpText(stage.trump)} (secret)` : 'Hidden';
  } else if (inPlay) {
    const known = inPlay.trump && trumpText(inPlay.trump);
    if (revealing) trump = 'Revealing…';
    else if (inPlay.trumpRevealed) trump = `${known ?? ''} revealed`;
    else trump = known ? `${known} (secret)` : 'Hidden';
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
          {teamsFrom(view.seat).map((team) => (
            <tr key={team}>
              <th scope="row">
                <TeamName team={team} you={you} />
              </th>
              <td>{inPlay ? inPlay.points[team] : 0}</td>
              <td>
                <span className={styles.spoken}>{signed(view.gamePoints[team])}</span>
                <Sixes
                  team={team}
                  gamePoints={view.gamePoints[team]}
                  matchLength={view.settings.matchLength}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className={styles.facts}>
        <div>
          <dt>Bid</dt>
          <dd>{bid}</dd>
          {stakes > 1 && <dd className={styles.stakes}>Counts {stakes}</dd>}
        </div>
        <div>
          <dt>Target</dt>
          <dd>{inPlay ? targetText(inPlay.target, inPlay.bid) : '–'}</dd>
        </div>
        <div>
          <dt>Trump</dt>
          <dd>{trump}</dd>
        </div>
      </dl>
    </div>
  );
}
