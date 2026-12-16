import type { Seat } from '../engine/seats';
import styles from './Table.module.css';

interface SeatLabel {
  seat: Seat;
  name: string;
  role: string;
}

// In the default, counter-clockwise order of play.
const SEATS: readonly SeatLabel[] = [
  { seat: 'south', name: 'South', role: 'You' },
  { seat: 'east', name: 'East', role: 'Opponent' },
  { seat: 'north', name: 'North', role: 'Your partner' },
  { seat: 'west', name: 'West', role: 'Opponent' },
];

/** A placeholder until the first playable version (roadmap phase 7). */
export function Table() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>29</h1>
      <ul className={styles.table} aria-label="Card table">
        {SEATS.map(({ seat, name, role }) => (
          <li key={seat} className={styles.seat} style={{ gridArea: seat }}>
            <span className={styles.name}>{name}</span>
            <span>{role}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
