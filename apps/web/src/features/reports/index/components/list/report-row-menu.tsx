'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { saveExport } from '@/client/exports/save-export';
import { mayAdminister, mayReadReportRecord } from '@/lib/membership';
import { useReportDeletion } from '@/shared/report-deletion';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import type { ReportRow } from '../../tools/reports';

/**
 * A row's ⋯ on S-06 (task 192; `design_spec.md` S-06's row, amended 19 Oct 2026 and 21 Dec 2026) — the inventory's
 * *Report actions*, named for its row so a screen reader's list of menus names each report. It holds, in order:
 *
 * - **Download the latest exported file**, on a filed row, for an editor or the administrator (task 216; 182/22 refuses
 *   a view-only member the file) and a monitor's officer (task 248.2), saved as a link saves it (`saveExport`);
 * - **Delete this report**, with its dialogue, for the Organization Administrator, set apart below the rule (task 192).
 *
 * *Open the report* left it for the row's own control (task 288). **A menu that would hold nothing is not drawn**, and
 * the row keeps its slot (`RowActions`): a ⋯ opening on nothing is a promise broken at the press.
 */
export function ReportRowMenu({
  row,
  membership,
}: {
  readonly row: ReportRow;
  readonly membership: AccountMembership | null;
}) {
  const t = useTranslations(REPORTS_MESSAGES);
  const canDelete = mayAdminister(membership);
  const latest = mayReadReportRecord(membership) ? (row.filed?.latestExportId ?? null) : null;
  const { item, dialogue } = useReportDeletion({
    id: row.id,
    entityName: row.entityName,
    fiscalYear: row.fiscalYear,
    archived: row.archived,
    locked: row.locked,
    exported: row.exported,
  });
  if (latest === null && !canDelete) return null;

  return (
    <>
      <OverflowMenu
        // The year as a string: ICU formats a number argument with grouping, which makes 2026 *2 026* (`i18n/formats.ts`).
        label={t('menu', { entity: row.entityName, year: String(row.fiscalYear) })}
        items={[
          ...(latest === null ? [] : [{ key: 'download', label: t('filed.downloadLatest'), onSelect: () => saveExport(latest) }]),
          ...(canDelete ? [item] : []),
        ]}
      />
      {canDelete ? dialogue : null}
    </>
  );
}
