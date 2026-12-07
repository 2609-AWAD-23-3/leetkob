import { useEffect } from 'react';

// TA screens refresh after an action or when the tab becomes visible again
// (T13 design decision 7); the event stream of the contract is for students.
export function useRefreshOnFocus(refresh: () => void) {
  useEffect(() => {
    function visible() {
      if (document.visibilityState === 'visible') refresh();
    }
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [refresh]);
}
