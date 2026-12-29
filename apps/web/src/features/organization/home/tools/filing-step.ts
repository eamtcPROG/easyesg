import type { AccountMembership } from '@easyesg/contracts';
import { creationQuery } from '@/features/reports/creation/tools/report-creation';
import { mayWrite } from '@/lib/membership';
import { ROUTES, reportOpeningRoute, withQuery } from '@/lib/routes';
import type { OverviewRow } from './overview';

/** What a reader can do next with a filing, or what stops them. */
export const FILING_STEP = {
  OPEN: 'open',
  START: 'start',
  ENTITY_ARCHIVED: 'entity_archived',
  PERIOD_LOCKED: 'period_locked',
} as const;

export type FilingStep =
  | { readonly kind: typeof FILING_STEP.OPEN | typeof FILING_STEP.START; readonly href: string }
  | { readonly kind: typeof FILING_STEP.ENTITY_ARCHIVED | typeof FILING_STEP.PERIOD_LOCKED };

/**
 * The one thing a reader can do with a filing — open its report, start one, or be told why neither — decided once for the
 * two regions of S-05 that offer it (tasks 32.4, 255, 288): *Needs your attention* ends a sentence with it and the table
 * ends a row with it. Two spellings of FR-25 would drift.
 *
 * **Opening a report is a read for everybody** — S-07 draws its own read-only state — while starting one is a write
 * `POST /reports` refuses a viewer, so a viewer is offered no start. **UX-13 in terms**: a locked period (UC-57) and an
 * archived entity (FR-20, task 187) both remove the start and each says so; the archive first, since the entity takes no
 * new report whatever the period's lock. `null` where there is nothing to do and nothing to explain: a viewer's own
 * standing is the global tier's to state once rather than each row's to repeat. The third cause, a suspended entitlement
 * (UC-142), is task 54's and is absent rather than guessed at.
 */
export const filingStepOf = ({
  row,
  membership,
}: {
  readonly row: OverviewRow;
  /** The reader's standing, which FR-25's one predicate is asked of here. */
  readonly membership: AccountMembership | null;
}): FilingStep | null => {
  if (row.reportId !== null) {
    // The step the period's row names, by task 35.3's rule — the report's own address is a redirect to the same.
    return { kind: FILING_STEP.OPEN, href: reportOpeningRoute({ reportId: row.reportId, module: row.resumeModule }) };
  }
  if (row.entityArchived) return { kind: FILING_STEP.ENTITY_ARCHIVED };
  if (row.periodLocked) return { kind: FILING_STEP.PERIOD_LOCKED };
  if (!mayWrite(membership)) return null;
  // The creation flow's own address, with the company and the year this row is about already chosen — the two ride its
  // query string precisely so a half-made report is a link.
  const query = creationQuery({ entityId: row.entityId, year: row.fiscalYear });
  return { kind: FILING_STEP.START, href: withQuery(ROUTES.REPORT_NEW, query) };
};
