'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { useMemo } from 'react';
import { unacknowledgedAnswer, writeKey } from '../../../tools/autosave-state';
import { withCommitted, withPending } from '../../../tools/values';
import { useAutosaveSelector } from '../../providers/autosave-context';

/** `tools/held-answer.ts`'s reading, followed: it moves when this field's own entries do and on nothing else. */
export function useHeldAnswer(served: DisclosureField): DisclosureField {
  const key = writeKey(served);
  const committed = useAutosaveSelector((state) => state.committed[key]);
  const waiting = useAutosaveSelector((state) => unacknowledgedAnswer(state, key));
  return useMemo(() => withPending(withCommitted(served, committed), waiting), [served, committed, waiting]);
}
