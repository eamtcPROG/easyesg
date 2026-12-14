import { API_OUTCOME, type ApiOutcome, type ListResult } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

/**
 * A page of either of A-22's lists, as the arm its section draws (tasks 239, 196) — A-08's log's page shape: `matched` is
 * what the filter admitted and pages count from, `total` every row on record, which tells the list's two empty states
 * apart.
 */
export type SupportListRead<TRow> =
  | { readonly kind: typeof REALM_READ.READY; readonly page: IndexPage<TRow> }
  | RealmReadFailure;

export const readSupportListOutcome = <TRow>(input: {
  readonly outcome: ApiOutcome<ListResult<TRow>>;
  readonly page: number;
  readonly pageSize: number;
}): SupportListRead<TRow> => {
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
