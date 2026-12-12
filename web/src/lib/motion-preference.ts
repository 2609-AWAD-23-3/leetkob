import { useSyncExternalStore } from 'react';

const reducedMotion = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const query = matchMedia(reducedMotion);
  query.addEventListener('change', onChange);
  // Bảng Giao diện tắt nền động bằng `data-motion="off"` trên <html>.
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion'],
  });
  return () => {
    query.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

function prefersReducedMotion() {
  return (
    matchMedia(reducedMotion).matches ||
    document.documentElement.dataset.motion === 'off'
  );
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReducedMotion);
}

/** Chỉ thiết lập của hệ điều hành, để bảng Giao diện giải thích vì sao nền động bị khoá. */
export function useSystemReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(reducedMotion).matches,
  );
}
