import type { OfferedLocales } from '@easyesg/contracts';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { API_OUTCOME } from '@/lib/api-outcome';
import { readLocaleOffer } from '@/lib/locale-offer';
import { detachedApi } from '@/server/api/api-client';

/** How long an answer is served with nothing asked behind it: the configuration store's own replica poll. */
const LOCALE_OFFER_FRESH_MS = 5_000;

/** The most this read can add to a page: just past NFR-37's p99, where the client's own limit is ten seconds. */
const LOCALE_OFFER_TIMEOUT_MS = 1_000;

interface HeldOffer {
  readonly locales: readonly Locale[];
  readonly freshUntil: number;
}

let held: HeldOffer | null = null;
let refreshing: Promise<HeldOffer> | null = null;

/**
 * The locales the platform offers (task 252; FR-63) — `GET /locales`, read by `proxy.ts` on every page request and
 * handed on from there to the layouts (`lib/offered-locales-header.ts`), so this is the one hold a process has.
 *
 * **No request waits while an answer is held** (task 274; `architecture.md` §12.5.6's task-274 row (1)). Past its five
 * seconds the answer is served as it is and one refresh runs behind the request that found it stale, so a publication
 * reaches the first page opened after that refresh — on a quiet process the page before it is routed by an answer of
 * any age, which the row accepts.
 *
 * **Only a process that has never had an answer makes a request wait**, up to this read's own limit, and one read
 * serves every request that arrives meanwhile.
 */
export async function offeredLocales(): Promise<readonly Locale[]> {
  if (held !== null && Date.now() < held.freshUntil) return held.locales;
  refreshing ??= refresh().finally(() => {
    refreshing = null;
  });
  return (held ?? (await refreshing)).locales;
}

/**
 * **A failed or unreadable answer keeps the one before it**, so a withdrawn locale stays withdrawn through an outage, and
 * offers every built locale where there was none — the interface as it was before task 252, never shrunk to Romanian by
 * a network blip. Either is held already stale (the row (2)): the next request is served it at once and asks again.
 *
 * It never rejects, which a promise nobody awaits must not: `detachedApi` answers every failure as an outcome, and
 * withholds the session because the proxy has no request scope and the read needs none.
 */
async function refresh(): Promise<HeldOffer> {
  const outcome = await detachedApi.get<OfferedLocales>('/locales', { timeoutMs: LOCALE_OFFER_TIMEOUT_MS });
  const offer = outcome.status === API_OUTCOME.Ok ? readLocaleOffer(outcome.value) : null;
  held =
    offer === null
      ? { locales: held?.locales ?? LOCALES, freshUntil: 0 }
      : { locales: offer, freshUntil: Date.now() + LOCALE_OFFER_FRESH_MS };
  return held;
}
