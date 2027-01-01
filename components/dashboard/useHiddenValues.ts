import { useEffect, useState } from 'react';

// Private numbers start hidden on every page load. Showing them lasts a few
// minutes, then they hide again, in case they were left open.

export const SHOW_MINUTES = 5;
const CHECK_EVERY = 1000;

export function useHiddenValues() {
  const [shownUntil, setShownUntil] = useState<number | null>(null);

  useEffect(() => {
    if (shownUntil === null) return;
    // Compares the clock instead of using one long timeout, which would pause
    // while the computer sleeps. Background tabs check when they come back.
    const check = () => {
      if (Date.now() >= shownUntil) setShownUntil(null);
    };
    const timer = setInterval(check, CHECK_EVERY);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [shownUntil]);

  const toggle = () => setShownUntil((until) => (until === null ? Date.now() + SHOW_MINUTES * 60_000 : null));
  return { hidden: shownUntil === null, toggle };
}
