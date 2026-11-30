import type { OfferedLocales } from '@easyesg/contracts';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { API_OUTCOME } from '@/lib/api-outcome';
import { readLocaleOffer } from '@/lib/locale-offer';
import { detachedApi } from '@/server/api/api-client';

/** How long one process keeps an answer: the configuration store's own replica poll (§12.5.6's task-252 row (2)). */
export const LOCALE_OFFER_HELD_MS = 5_000;

interface HeldOffer {
  readonly locales: readonly Locale[];
  readonly until: number;
}

let held: HeldOffer | null = null;
let inFlight: Promise<readonly Locale[]> | null = null;

/**
 * The locales the platform offers (task 252; FR-63; `architecture.md` §12.5.6's task-252 row (2)) — `GET /locales`,
 * read by `proxy.ts` on every page request and by the dynamic groups' layouts for their language choices.
 *
 * **Held five seconds**, the store's replica poll, so a publication reaches a reader within five seconds of reaching the
 * api, and a page's requests — the document, its prefetches — ask once between them. One read is in flight at a time, so
 * a burst on a cold process asks once too. **The hold is per bundle**: the proxy and the pages are compiled apart and do
 * not share this module's state, so each asks on its own and the two may disagree for up to five seconds.
 *
 * **`detachedApi`**, because the proxy has no request scope, and the read needs none: it is public and worded in no
 * language. **A failed or unreadable answer offers every built locale and is not held** — the interface as it was before
 * this task, never shrunk to Romanian by a network blip — so the next request asks again.
 */
export function offeredLocales(): Promise<readonly Locale[]> {
  if (held !== null && Date.now() < held.until) return Promise.resolve(held.locales);
  inFlight ??= readOffer().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function readOffer(): Promise<readonly Locale[]> {
  const outcome = await detachedApi.get<OfferedLocales>('/locales');
  const offer = outcome.status === API_OUTCOME.Ok ? readLocaleOffer(outcome.value) : null;
  if (offer === null) return LOCALES;
  held = { locales: offer, until: Date.now() + LOCALE_OFFER_HELD_MS };
  return offer;
}
