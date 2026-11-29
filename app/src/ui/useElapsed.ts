import { useEffect, useState } from "react";

/** Seconds elapsed while `active`; resets to 0 when it stops. Used for the
 *  honest elapsed counters (screening, drafting, download fallback). */
export function useElapsed(active: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) {
      setSeconds(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [active]);
  return seconds;
}
