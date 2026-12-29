'use client';

import type { FieldValue } from '@easyesg/validation';
import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { answeredKeys, reveal } from '../../../tools/answered';
import { answersHeld } from '../../../tools/answers-held';
import { useAutosaveNow } from '../../providers/autosave-context';

/**
 * *Show only what's left* (task 290): what the switch hid, or `null` while it is off.
 *
 * **Read once, at the press** — the questions answered then, as the wizard holds them, so a card stays where it is as its
 * answer is given. The queue is asked at the press and followed by nobody (task 276.2).
 *
 * **An address that names a hidden field brings it back**: S-08's link to a field on this step is a fragment (task 42.3),
 * and `FieldFocus` lands on it when the browser announces the change. This listener captures, so it is called before that
 * one, and it commits before it returns — the field is on the page by the time focus is moved into it.
 */
export function useLeftOnly(served: readonly FieldValue[]): {
  readonly hidden: ReadonlySet<string> | null;
  readonly filter: (filtering: boolean) => void;
  /** Questions with nothing left to hide them for: a removed row's, which a blank one may ask again (task 313). */
  readonly unhide: (keys: readonly string[]) => void;
} {
  const now = useAutosaveNow();
  const [hidden, setHidden] = useState<ReadonlySet<string> | null>(null);

  const filter = useCallback(
    (filtering: boolean) => {
      setHidden(
        filtering
          ? reveal({ hidden: answeredKeys(answersHeld({ served, state: now() })), hash: window.location.hash })
          : null,
      );
    },
    [served, now],
  );

  const unhide = useCallback((keys: readonly string[]) => {
    setHidden((current) => (current === null ? null : new Set([...current].filter((key) => !keys.includes(key)))));
  }, []);

  const filtering = hidden !== null;
  useEffect(() => {
    if (!filtering) return;
    const show = () => {
      flushSync(() => {
        setHidden((current) => (current === null ? null : reveal({ hidden: current, hash: window.location.hash })));
      });
    };
    window.addEventListener('hashchange', show, { capture: true });
    return () => window.removeEventListener('hashchange', show, { capture: true });
  }, [filtering]);

  return { hidden, filter, unhide };
}
