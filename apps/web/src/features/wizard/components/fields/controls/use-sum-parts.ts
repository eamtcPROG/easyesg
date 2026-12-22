'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { useCallback } from 'react';
import type { AutosaveState } from '../../../tools/autosave-state';
import { enteredParts, sameParts, type SumPart } from '../../../tools/worked-out';
import { useAutosaveSelector } from '../../providers/autosave-context';

/** The parts of a sum as the api last acknowledged them (task 290) — selected, so the box moves with its own parts alone. */
export function useSumParts(field: DisclosureField, served: ReadonlyMap<string, string | null>): readonly SumPart[] {
  const select = useCallback(
    (state: AutosaveState) => enteredParts({ field, served, committed: state.committed }),
    [field, served],
  );
  return useAutosaveSelector(select, sameParts);
}
