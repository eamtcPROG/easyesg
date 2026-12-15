import { API_OUTCOME, type AdoptionMetrics, type ApiOutcome } from '@easyesg/contracts';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

export type MetricsRead = { readonly kind: typeof REALM_READ.READY; readonly metrics: AdoptionMetrics } | RealmReadFailure;

/** A-06's read as the section's arms: the figures, or why there are none (task 69). */
export const readMetricsOutcome = (outcome: ApiOutcome<AdoptionMetrics>): MetricsRead =>
  outcome.status === API_OUTCOME.Ok ? { kind: REALM_READ.READY, metrics: outcome.value } : realmReadFailureOf(outcome);
