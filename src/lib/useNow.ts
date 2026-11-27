import { useEffect, useState } from 'react';

/** Seconds timestamp that updates every second while `active` and the window is visible. */
export function useProgressTicker(active: boolean) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setNow(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
