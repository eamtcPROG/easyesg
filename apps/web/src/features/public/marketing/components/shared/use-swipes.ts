import { useSyncExternalStore } from 'react';

/**
 * Whether the window is narrow enough that the home's steps and topics are carousels — the width `marketing-carousel.
 * module.css` turns them at. Only what CSS cannot say needs it: a region that scrolls takes a tab stop, and the same
 * region laid out whole must not.
 *
 * In `shared/` because the carousel is, and both of its uses scroll. The server answers *no*, the layout drawn whole.
 */
const SWIPES = '(max-width: 45rem)';

const query = () => (typeof window.matchMedia === 'function' ? window.matchMedia(SWIPES) : null);

const subscribe = (onChange: () => void) => {
  const list = query();
  list?.addEventListener('change', onChange);
  return () => list?.removeEventListener('change', onChange);
};

const read = () => query()?.matches ?? false;

export function useSwipes(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
