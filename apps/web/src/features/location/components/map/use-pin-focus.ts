'use client';

import { useCallback, useMemo, useRef, type RefCallback } from 'react';

export interface PinFocus {
  /** Goes on the pin. */
  readonly hold: RefCallback<HTMLButtonElement>;
  /** Moves the reader to the pin, now or as soon as there is one. */
  readonly give: () => void;
}

/**
 * The reader's focus handed to the pin (tasks 292, 315): the button that put it on the map, or put it back, is gone the
 * moment it has done so, and focus left on nothing starts the page again.
 *
 * **Without scrolling**: a pin off the map's edge is brought into view by the map, not by the page under it.
 */
export function usePinFocus(): PinFocus {
  const pin = useRef<HTMLButtonElement | null>(null);
  const awaited = useRef(false);
  const hold = useCallback((element: HTMLButtonElement | null) => {
    pin.current = element;
    if (element === null || !awaited.current) return;
    awaited.current = false;
    element.focus({ preventScroll: true });
  }, []);
  const give = useCallback(() => {
    if (pin.current === null) awaited.current = true;
    else pin.current.focus({ preventScroll: true });
  }, []);
  return useMemo(() => ({ hold, give }), [hold, give]);
}
