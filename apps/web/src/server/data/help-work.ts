import 'server-only';
import { cache } from 'react';
import type {
  AccountSupportRequests,
  FieldStanding,
  Report,
  ReportFactorSet,
  SavedHelpArticle,
} from '@easyesg/contracts';
import { api } from '@/server/api/api-client';

/**
 * The reader's work as the help reads it (task 235; `architecture.md` §12.5.6's task-235 row) — asked only for a reader
 * the route says is signed in, so a visitor's page asks none of them. `cache()`d per request, so S-33's section and its
 * cards read one list.
 */

/** The reports the reader's organization holds — `GET /reports`, the whole list — of which the help names one. */
export const readReaderReports = cache(() => api.getList<Report>('/reports'));

/** S-32's *Saved* and S-33's toggle: the account's saved articles in force, newest saved first. */
export const readSavedArticles = cache(() => api.getList<SavedHelpArticle>('/account/saved-articles'));

/**
 * S-33's *Apply this to your report*: where each of the article's fields stands in the report. The fields are one
 * comma-joined string, so `cache()` keys on a value rather than on an array's identity.
 */
export const readFieldStandings = cache((reportId: string, elements: string) =>
  api.getList<FieldStanding>(
    `/reports/${encodeURIComponent(reportId)}/field-standings?elements=${encodeURIComponent(elements)}`,
  ),
);

/**
 * S-34's *Sent with your message* (task 236; §12.5.6's task-236 row (3)): the factor set a report's figures use — its
 * latest run's, else the set in force for its period's start — named as the request will record it, `null` where neither
 * reads.
 */
export const readReportFactorSet = cache((reportId: string) =>
  api.get<ReportFactorSet>(`/reports/${encodeURIComponent(reportId)}/factor-set`),
);

/**
 * S-34's *Your earlier requests* (task 239; §12.5.6's task-239 row (4)): the account's requests to support, newest first,
 * at most fifty with the total — the account's whatever organization is bound.
 */
export const readOwnSupportRequests = cache(() => api.get<AccountSupportRequests>('/account/support-requests'));
