import styles from './Speaking.module.css';

/** The sign on the corner of a seat whose player is speaking. It stands still, to be calm. */
export function Speaking() {
  return (
    <svg className={styles.sign} viewBox="0 0 18 18" role="img" aria-label="Speaking">
      <rect x="4" y="7" width="2" height="4" rx="1" />
      <rect x="8" y="4" width="2" height="10" rx="1" />
      <rect x="12" y="6" width="2" height="6" rx="1" />
    </svg>
  );
}
