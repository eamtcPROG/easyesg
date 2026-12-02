import 'server-only';
import { cache } from 'react';
import type { FieldStanding, Report, SavedHelpArticle } from '@easyesg/contracts';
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
