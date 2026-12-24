import type { ReactNode } from 'react';
import { PublicFrame } from '@/shared/public-frame';
import { activateRequestLocale, type LocaleParams } from '@/i18n/page';

/**
 * The public documents' chrome — the legal set today — around `shared/public-frame.tsx`, which the help centre's layout
 * draws too for a reader with no session (task 77; `architecture.md` §12.5.6's task-77 row (10)).
 *
 * **The chrome is rendered here, not per screen (task 74.1)** — the mirror of `(app)`'s layout
 * holding `GlobalTier`, and for the same reason: "on every screen in the group" is a property of
 * the layout, and a header composed per page is one a new page can be added without.
 *
 * **Its own group inside `(public)` since task 305**, when the marketing home took a chrome of its own
 * (`(home)/layout.tsx`, which says what may be cached here and how). The legal document page opts out of that caching:
 * it reads A-21's operator per request. Phase 10 depends on nothing from phases 4-9, and nothing later depends on it;
 * the `web-public-is-a-leaf` boundary rule keeps that true.
 */
export default async function PublicDocumentsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: LocaleParams;
}) {
  // Pinned here as well as in the page (`(home)/layout.tsx` says why).
  await activateRequestLocale(params);

  return <PublicFrame>{children}</PublicFrame>;
}
