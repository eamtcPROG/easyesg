'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { progressPanelHref, readProgressPanel, type ProgressPanel } from '../../tools/reminder';

/**
 * S-47's open dialogue, read from the address, and the two moves that change it (`reminder.ts`'s `PROGRESS_PANEL`) —
 * S-46's `useRequestPanel` for this screen's one dialogue. **A shallow move**: Next's router follows
 * `history.pushState` and `useSearchParams` with it, and the server is not asked. Each pushes an entry, so Back closes it.
 *
 * **In `shared/` because more than one sibling reads it**: the list, which opens the reminder, and the reminder.
 */
export function useProgressPanel(): {
  readonly panel: ProgressPanel | null;
  readonly openPanel: (panel: ProgressPanel) => void;
  readonly closePanel: () => void;
} {
  const address = useSearchParams();
  const show = useCallback((panel: ProgressPanel | null) => {
    const { pathname, search } = window.location;
    const next = progressPanelHref({ pathname, search, panel });
    if (next === `${pathname}${search}`) return;
    window.history.pushState(null, '', next);
  }, []);
  const openPanel = useCallback((panel: ProgressPanel) => show(panel), [show]);
  const closePanel = useCallback(() => show(null), [show]);
  return { panel: readProgressPanel(address), openPanel, closePanel };
}
