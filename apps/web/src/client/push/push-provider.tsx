'use client';

import { createContext, useEffect, type ReactNode } from 'react';
import { keptForAccount } from '@/client/account/kept-for-account';
import type { FrameHub } from './frame-hub';
import { TabPush } from './tab-push';

/** The tab's registry, for `useFrame`. `null` outside the provider, where nothing is ever pushed. */
export const PushContext = createContext<FrameHub | null>(null);

const tabPush = keptForAccount(() => new TabPush());

/**
 * AD-15's accelerator for the authenticated shell (task 149; §12.5.6's task-149 row) — one socket per tab, handing
 * each frame to the surfaces that subscribed through `useFrame`, and **drawing nothing**: UX-138 admits no connected,
 * disconnected or reconnecting state, which is honest only because every surface still polls its authority (NFR-110).
 *
 * **`apiOrigin` is `PUBLIC_API_URL`'s, read by the server at request time**, so no build inlines it; `null` means the
 * accelerator is off and no socket is ever opened — every surface runs on its poll alone, which is the floor.
 *
 * **Wanted while the tab is visible and a surface subscribes** (`want-while-demanded.ts`), and **kept for the account
 * across a remount** since task 276.4: `(app)` and `(help)` each mount this, and crossing between them finds the socket
 * the first one opened. Nothing is undone on unmount — the last surface leaving is what closes it.
 */
export function PushProvider({
  accountId,
  apiOrigin,
  children,
}: {
  readonly accountId: string | null;
  readonly apiOrigin: string | null;
  readonly children: ReactNode;
}) {
  const push = tabPush({ accountId });

  useEffect(() => {
    if (apiOrigin !== null) push.start(apiOrigin);
  }, [apiOrigin, push]);

  return <PushContext.Provider value={push.hub}>{children}</PushContext.Provider>;
}
