import 'server-only';
import { cache } from 'react';
import type { AccountMembership } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/**
 * The caller's memberships, read once per request (task 30.1).
 *
 * **`cache()` is the point of this module.** The global tier names the active organization on every
 * authenticated screen, and S-05 lists the same collection as its own content (task 30.5) — a
 * layout and a page render in the same pass, so without this the product's most-rendered read would
 * go out twice on every navigation. React's per-request memoization is the idiom for exactly that;
 * it is scoped to one render, so it is not a cache in the §14.2 sense and cannot serve one tenant's
 * answer to another.
 *
 * **A failure is `null`, not an empty list**, which is `server/post-sign-in.ts`'s distinction and
 * the same one for the same reason: `[]` means the account genuinely belongs to nothing and is what
 * sends someone to S-04, while `null` means we could not find out. The global tier renders without
 * its organization region in both cases and states nothing it does not know; sign-in's own failure
 * has a screen (S-35) because there the answer decides where the person goes.
 *
 * **A session the api has ended is neither** (tasks 160, 161): the api client sends the reader to sign in
 * from inside this read. The global tier awaits it outside every boundary in the `(app)` layout, so on
 * every authenticated screen that redirect is answered before anything is sent.
 *
 * **The reads alone are here** (task 269): what a membership means — may it write, administer, is it a firm's — is
 * `lib/membership.ts`'s, pure, so a Client Component handed the membership reads the same predicates.
 */
export const readMemberships = cache(async (): Promise<AccountMembership[] | null> => {
  const outcome = await readMembershipsOutcome();
  return outcome.status === API_OUTCOME.Ok ? outcome.value.items : null;
});

/**
 * The same read with its outcome kept — for §4.3's branch as S-35 and S-37 follow it, which must tell `[]`
 * from a read that failed (task 160). **One request between the two**: both are `cache()`d and
 * `readMemberships` is built on this, so a layout and the branch in one render still ask once — and, since
 * task 161, give the same redirect when the session has ended, because it is the same read.
 */
export const readMembershipsOutcome = cache(() => api.getList<AccountMembership>('/memberships'));

/**
 * The organization this request is acting for, or `null`.
 *
 * The `active` flag is the API's own resolution — `AuthGuard`'s `selectActiveMembership`, projected
 * onto the read (task 30.1). This app never computes it: UX-2 makes the active organization a
 * property of the session, and a second answer derived here — "the only membership", say — would be
 * right until the day someone holds two, and wrong invisibly.
 */
export const readActiveMembership = async (): Promise<AccountMembership | null> =>
  (await readMemberships())?.find((membership) => membership.active) ?? null;
