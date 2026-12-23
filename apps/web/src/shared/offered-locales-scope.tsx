import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { OFFERED_LOCALES_HEADER, offeredLocalesFromHeader } from '@/lib/offered-locales-header';
import { OfferedLocalesProvider } from './offered-locales';

/**
 * The offer handed to the language choices beneath a dynamic group (task 252; FR-63; `architecture.md` §12.5.6's
 * task-252 row (3)) — `(app)`, `(help)` and `(identity)` each wrap their chrome in it. **Never in the public zone**:
 * reading the request there would end the marketing home's static rendering (§14.2).
 *
 * **It reads what `proxy.ts` routed this request by and asks for nothing** (task 274; the task-274 row (4)), so the
 * chrome renders without a wait outside any boundary and lists exactly the locales the proxy serves.
 *
 * **In `shared/`** for those three layouts, being no feature's.
 */
export async function OfferedLocalesScope({ children }: { readonly children: ReactNode }) {
  const offered = offeredLocalesFromHeader((await headers()).get(OFFERED_LOCALES_HEADER));
  return <OfferedLocalesProvider locales={offered}>{children}</OfferedLocalesProvider>;
}
