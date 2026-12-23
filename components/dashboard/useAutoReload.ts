import { useEffect, useRef } from 'react';

// Keeps a dashboard left open all day fresh by reloading it every hour.
// Only while the tab is visible and untouched for a few minutes; a tab that
// comes back after more than an hour reloads right away. Never while a change
// is saving, has failed to save, or a form has text in it.

const MAX_AGE = 60 * 60_000;
const IDLE = 5 * 60_000;
const CHECK_EVERY = 60_000;
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

// Open add/edit forms. Fields that save by themselves opt out with data-autosaves.
function hasDraft() {
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'main input:not([type=checkbox]):not([data-autosaves]), main textarea:not([data-autosaves])'
  );
  return [...fields].some((f) => f.value.trim() !== '');
}

// A reload while offline would replace the dashboard with an error page
// that never recovers, so make sure the site answers first.
async function siteAnswers() {
  try {
    const res = await fetch('/images/logo-fkodama.png', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// `busy`: a change is unsaved (still saving, or failed to save).
export function useAutoReload(busy: boolean) {
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    const loadedAt = Date.now();
    let touchedAt = loadedAt;
    let checking = false;

    const due = (needIdle: boolean) =>
      document.visibilityState === 'visible' &&
      Date.now() - loadedAt >= MAX_AGE &&
      (!needIdle || Date.now() - touchedAt >= IDLE) &&
      !busyRef.current &&
      !hasDraft();

    const check = async (needIdle: boolean) => {
      if (checking || !due(needIdle)) return;
      checking = true;
      const ok = await siteAnswers();
      checking = false;
      // Things may have changed while waiting for the answer.
      if (ok && due(needIdle)) window.location.reload();
    };

    const onTouch = () => {
      touchedAt = Date.now();
    };
    const onVisible = () => void check(false);
    const timer = setInterval(() => void check(true), CHECK_EVERY);
    document.addEventListener('visibilitychange', onVisible);
    for (const e of ACTIVITY) window.addEventListener(e, onTouch, { passive: true });
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      for (const e of ACTIVITY) window.removeEventListener(e, onTouch);
    };
  }, []);
}
