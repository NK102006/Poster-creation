import { useLayoutEffect } from 'react';

// The app switches pages without a full load, so the browser would otherwise
// keep the previous page's scroll position (or restore it on Back).
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}

/**
 * Scroll the window to the top whenever any of `keys` changes (and on mount),
 * before the new page is painted, so every page opens at its top.
 */
export function useScrollToTop(...keys) {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, keys);
}
