import { useEffect, useSyncExternalStore } from 'react';

const minuteMs = 60_000;
const listeners = new Set<() => void>();
let now = Date.now();
let timer: number | undefined;

function tick() {
  now = Date.now();
  for (const notify of listeners) notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === undefined) {
    now = Date.now();
    timer = window.setInterval(tick, minuteMs);
    document.addEventListener('visibilitychange', tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  return now;
}

export function useMinuteClock(deadline?: string) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);
  const end = deadline ? Date.parse(deadline) : NaN;
  useEffect(() => {
    // Wake every subscriber at the boundary, even between minute ticks.
    if (!Number.isFinite(end) || end <= snapshot) return;
    const delay = end - Date.now();
    if (delay > minuteMs) return;
    const alarm = window.setTimeout(tick, Math.max(0, delay));
    return () => window.clearTimeout(alarm);
  }, [end, snapshot]);
  return snapshot;
}
