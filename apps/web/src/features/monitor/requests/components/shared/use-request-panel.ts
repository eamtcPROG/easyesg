'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import {
  readPanelRequest,
  readRequestPanel,
  requestPanelHref,
  type RequestPanel,
} from '../../tools/report-requests';

/**
 * S-46's open dialogue, read from the address, and the two moves that change it (`report-requests.ts`'s
 * `REQUEST_PANEL`). **A shallow move**: Next's router follows `history.pushState` and `useSearchParams` with it, and the
 * server is not asked, nothing it reads having changed — S-16's way. Each pushes an entry, so Back closes a dialogue.
 *
 * **In `shared/` because more than one sibling reads it**: the list and its row actions, the dialogues, and the state
 * that starts the first ask.
 */
export function useRequestPanel(): {
  readonly panel: RequestPanel | null;
  readonly request: string | null;
  readonly openPanel: (input: { readonly panel: RequestPanel; readonly request?: string }) => void;
  readonly closePanel: () => void;
} {
  const address = useSearchParams();
  const show = useCallback((input: { readonly panel: RequestPanel | null; readonly request?: string | null }) => {
    const { pathname, search } = window.location;
    const next = requestPanelHref({ pathname, search, ...input });
    if (next === `${pathname}${search}`) return;
    window.history.pushState(null, '', next);
  }, []);
  const openPanel = useCallback(
    (input: { readonly panel: RequestPanel; readonly request?: string }) => show(input),
    [show],
  );
  const closePanel = useCallback(() => show({ panel: null }), [show]);
  return { panel: readRequestPanel(address), request: readPanelRequest(address), openPanel, closePanel };
}
