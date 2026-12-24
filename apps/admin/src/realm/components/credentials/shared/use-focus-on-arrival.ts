import { useEffect, useRef, type RefObject } from 'react';

/**
 * **Admission test** (`shared-admission-test`): read by the card itself and by the steps two of the region folders draw.
 *
 * A ref whose element takes the focus as it is drawn (task 294). A card's trigger gives way to the form it opens, and the
 * form to a secret or a set of codes: each replaces the control the reader had just pressed, and a keyboard or a screen
 * reader left on nothing starts again at the top of the page.
 */
export function useFocusOnArrival<T extends HTMLElement>(arriving = true): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (arriving) ref.current?.focus();
  }, [arriving]);
  return ref;
}
