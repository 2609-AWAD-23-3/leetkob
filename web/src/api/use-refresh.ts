import { useEffect } from 'react';

// Keep visibility refresh as a fallback even on screens that also use SSE.
export function useRefreshOnFocus(refresh: () => void) {
  useEffect(() => {
    function visible() {
      if (document.visibilityState === 'visible') refresh();
    }
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [refresh]);
}
