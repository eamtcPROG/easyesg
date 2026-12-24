import { ENTITY_STATUS, REPORT_STATUS, type ListedReport } from '@easyesg/contracts';
import { reportOpeningRoute } from '@/lib/routes';
import type { OriginStep } from '@/lib/help-origin';
import type { NamedModule } from '@/lib/module-names';

/**
 * The draft the help names (task 235; `architecture.md` §12.5.6's task-235 row (2)) — S-32's *Because you have a draft
 * open* and S-33's *Apply this to your report* name the same report. **The one the origin names where the reader's
 * `GET /reports` lists it**, so a report of another organization falls back as no report does, with the origin's
 * module; **otherwise the open report changed last** — not filed, not locked, its entity not archived, the latest
 * `lastActivityAt`, S-05's *where did I leave off* — with no module.
 *
 * **In the help's `shared/` because S-32, S-33 and S-34 all name that draft.**
 */
export interface OpenDraft {
  readonly report: ListedReport;
  /** The step's module, or `null` where the origin named none. */
  readonly module: NamedModule | null;
}

const isOpenDraft = (report: ListedReport): boolean =>
  report.status !== REPORT_STATUS.FILED &&
  !report.locked &&
  report.subject.entityStatus !== ENTITY_STATUS.ARCHIVED;

export const openDraftOf = (input: {
  /** What `GET /reports` lists the reader. */
  readonly reports: readonly ListedReport[];
  readonly origin: OriginStep | null;
}): OpenDraft | null => {
  const named = input.origin === null ? undefined : input.reports.find((report) => report.id === input.origin?.reportId);
  if (named !== undefined) return { report: named, module: input.origin?.module ?? null };
  const latest = input.reports
    .filter(isOpenDraft)
    .reduce<ListedReport | null>((best, report) => (best === null || report.lastActivityAt > best.lastActivityAt ? report : best), null);
  return latest === null ? null : { report: latest, module: null };
};

/** *Back to*: the step the help was opened from, or the one the report opens at — where work last happened (task 275.4). */
export const draftHref = (draft: OpenDraft): string =>
  reportOpeningRoute({ reportId: draft.report.id, module: draft.module ?? draft.report.resumeModule });
