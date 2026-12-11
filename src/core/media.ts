import { useSyncExternalStore } from 'react';

/** Phone layout breakpoint used across the site (matches the CSS @media rules). */
export const PHONE_QUERY = '(max-width: 600px)';

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsPhone = () => useMedia(PHONE_QUERY);
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');
