import { useEffect, useState } from 'react';
import { localDate } from '../api/tv2';

// Refresh at the next minute boundary and when a suspended tab becomes active.
export function useVenueClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      timer = window.setTimeout(refresh, 60_000 - current % 60_000);
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return { now, today: localDate(now), setNow };
}
