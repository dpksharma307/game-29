import { useEffect, useState } from 'react';

/** From here on, the time left stands out and is announced. */
export const FEW_SECONDS = 10;

/** The whole seconds until a moment, counting down, or null without one. */
export function useSecondsLeft(endsAt: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const left = endsAt - current;
      // Wakes up just after the number changes.
      if (left > 0) timer = setTimeout(tick, (left % 1000) + 20);
    };
    tick();
    return () => {
      clearTimeout(timer);
    };
  }, [endsAt]);
  return endsAt === null ? null : Math.max(0, Math.ceil((endsAt - now) / 1000));
}
