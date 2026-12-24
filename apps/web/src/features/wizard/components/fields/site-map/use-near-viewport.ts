'use client';

import { useCallback, useState, type RefCallback } from 'react';

/** About a screen ahead of the reader: a map asked for here is drawn by the time it is reached. */
const AHEAD = '400px';

/**
 * Whether an element is on screen or about to be (task 292) — what decides that a site's map is worth drawing.
 *
 * **It answers *no* again once the element is far off**: a browser keeps a handful of drawing contexts and takes back
 * the oldest without asking, so a company of twenty sites would find its first maps gone blank. **Never while the reader
 * is in it**, or an arrow key that scrolled the page would take the pin from under their hands.
 *
 * A browser with no `IntersectionObserver` is answered *yes* at once.
 */
export function useNearViewport(): { readonly near: boolean; readonly frame: RefCallback<HTMLElement> } {
  const [near, setNear] = useState(false);
  const frame = useCallback((element: HTMLElement | null) => {
    if (element === null) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.at(-1)?.isIntersecting ?? false;
        setNear((held) => seen || (held && element.contains(document.activeElement)));
      },
      // The screen scrolls a region of its own, whose edge `rootMargin` does not move and `scrollMargin` does.
      { rootMargin: AHEAD, scrollMargin: AHEAD },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { near, frame };
}
