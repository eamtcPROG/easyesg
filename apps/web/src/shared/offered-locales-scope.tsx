import type { ReactNode } from 'react';
import { offeredLocales } from '@/server/data/locale-offer';
import { OfferedLocalesProvider } from './offered-locales';

/**
 * The offer read for a dynamic group and handed to the language choices beneath it (task 252; FR-63; `architecture.md`
 * §12.5.6's task-252 row (3)) — `(app)`, `(help)` and `(identity)` each wrap their chrome in it. **Never in the public
 * zone**: reading per request there would end the marketing home's static rendering (§14.2).
 *
 * The read is `server/data/locale-offer.ts`, held five seconds — but **the proxy and the pages are separate bundles**,
 * each with its own hold, so the chrome may list what the proxy has stopped routing to for up to five seconds after a
 * publication; a choice made in that window lands on the source locale's address, which is the redirect's answer.
 */
export async function OfferedLocalesScope({ children }: { readonly children: ReactNode }) {
  return <OfferedLocalesProvider locales={await offeredLocales()}>{children}</OfferedLocalesProvider>;
}
