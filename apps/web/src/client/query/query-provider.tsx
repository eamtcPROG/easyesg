'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { keptForAccount } from '@/client/account/kept-for-account';

const tabQueryClient = keptForAccount(
  () =>
    new QueryClient({
      defaultOptions: {
        // A poll declares its own interval rather than inheriting a refetch on every focus (UX-116), and a
        // failed poll backs off on its own schedule rather than retrying at once (`client/polling`).
        queries: { refetchOnWindowFocus: false, retry: false },
      },
    }),
);

/**
 * TanStack Query's one client for the authenticated shell (task 35.2; moved up by task 50.2.1).
 *
 * **It lived in the wizard until the unread count arrived**, because autosave was its only consumer and a
 * provider here would have put the library in every authenticated screen's bundle for a consumer none of them
 * had. The count is on every signed-in screen (UX-62), so the provider moved up to meet it, as its own docblock
 * recorded it would — one client, not a second one beside the wizard's.
 *
 * **Client islands only** (`apps/web/CLAUDE.md`): every `queryFn` points at the token-attaching pass-through, never
 * at the API's own origin, which is what keeps the access token out of browser JavaScript (AD-9, AD-12).
 *
 * **One client for the tab and the account, not one per mount, since task 276.4** (`architecture.md` §12.5.6's task-276
 * row (7)): `(app)` and `(help)` are two layouts and each mounts this, so a client made here was thrown away by every
 * crossing between them with what it held. On the server each render still makes its own, which is
 * `kept-for-account.ts`'s rule and the reason it was per mount before: one shared there would carry one request's data
 * into another's.
 */
export function QueryProvider({ accountId, children }: { readonly accountId: string | null; readonly children: ReactNode }) {
  return <QueryClientProvider client={tabQueryClient({ accountId })}>{children}</QueryClientProvider>;
}
