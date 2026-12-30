import { useCallback, useSyncExternalStore } from 'react';

export const MEDIA = {
  /** The device prefers dark. The stylesheets answer this themselves; a map is painted from colours read once. */
  DARK: '(prefers-color-scheme: dark)',
  /** Below `medium` (`design_spec.md` §4.1), where the shared dialogue fills the frame, written as the stylesheets do. */
  COMPACT: '(max-width: 39.9375rem)',
} as const;

/**
 * What the window or the device is, where a map has to be told and a stylesheet cannot (tasks 292, 315). *No* on the
 * server, which knows neither; nothing drawn there asks.
 */
export function useMedia(query: (typeof MEDIA)[keyof typeof MEDIA]): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const watched = window.matchMedia(query);
      watched.addEventListener('change', changed);
      return () => watched.removeEventListener('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
