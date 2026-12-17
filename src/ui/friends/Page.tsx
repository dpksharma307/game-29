import { useEffect, useRef, type ReactNode } from 'react';
import styles from './friends.module.css';

/** A screen outside the table. It takes focus if the last screen took it away. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const page = useRef<HTMLElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus();
  });
  return (
    <main ref={page} className={styles.page} tabIndex={-1}>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
