import { useSyncExternalStore } from 'react';

/** `medium` and up (`design_spec.md` §4.1), in the unit the stylesheets write the same boundary in. */
const ROOM = '(min-width: 40rem)';

const subscribe = (changed: () => void): (() => void) => {
  const query = window.matchMedia(ROOM);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/**
 * Whether the window is wide enough for a card to stand open over the page (task 288; UX-86). **No on the server**, which
 * knows no width: folded is the state that covers least, so it is what a page is drawn with until the browser answers.
 */
export const useRoomToFloat = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(ROOM).matches,
    () => false,
  );
