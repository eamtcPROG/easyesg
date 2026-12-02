import { API_OUTCOME, type ApiOutcome, type ConsoleSupportRequest, type ListResult } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

/**
 * A-22's read, as the arm its section draws (task 239) — A-08's log's page shape: `matched` is what the status filter
 * admitted and pages count from, `total` every request on record, which tells the list's two empty states apart.
 */
export type SupportRequestsRead =
  | { readonly kind: typeof REALM_READ.READY; readonly page: IndexPage<ConsoleSupportRequest> }
  | RealmReadFailure;

export const readSupportRequestsOutcome = (input: {
  readonly outcome: ApiOutcome<ListResult<ConsoleSupportRequest>>;
  readonly page: number;
  readonly pageSize: number;
}): SupportRequestsRead => {
  const { outcome } = input;
  if (outcome.status !== API_OUTCOME.Ok) return realmReadFailureOf(outcome);
  return {
    kind: REALM_READ.READY,
    page: {
      rows: outcome.value.items,
      matched: outcome.value.total,
      total: outcome.value.unfiltered ?? outcome.value.total,
      page: input.page,
      pageSize: input.pageSize,
    },
  };
};
