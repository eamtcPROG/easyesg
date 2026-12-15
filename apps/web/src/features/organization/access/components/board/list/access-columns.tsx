'use client';

import { COLUMN_ALIGN, type DataTableColumn } from '@easyesg/ui';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { useFormatter, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import {
  ACCESS_COLUMN,
  ACCESS_ROW_KIND,
  ACCESS_STANDING,
  type AccessColumnKey,
  type AccessRow,
} from '../../../tools/access';
import { FIRM_ARM } from '../../../tools/firm-staff';
import { useAccess } from '../../shared/access-context';
import { ClientsCell } from './clients-cell';
import { PersonCell } from './person-cell';
import { RoleCell } from './role-cell';
import { StandingCell } from './standing-cell';
import { RowActions } from './row-actions';

/**
 * S-16's four columns and its action column — and, for an advisory firm, a fifth after the role (task 116.6).
 *
 * **The table's columns, not the screen's.** They live here rather than inline in the list because
 * they are the one part of the Index that is genuinely about *this* data — how a standing becomes a
 * chip, how an instant becomes a sentence — and reading that beside the table's markup buried both.
 *
 * The two cells that act (`RoleCell`, `RowActions`) take only the row: everything else reaches them
 * through `useAccess()`. That is what removed five props from one and four from the other, and it
 * is why this hook has no parameters at all.
 */

/**
 * `attention` for a lapsed invitation is the one non-obvious mapping, and it is the reason the tone
 * exists: an expired invitation is not an error the reader made, it is a thing that has quietly
 * stopped working and wants a resend. `error` would overstate it; `pending` would hide it.
 */
export function useAccessColumns(): readonly DataTableColumn<AccessRow, AccessColumnKey>[] {
  const t = useTranslations(ACCESS_MESSAGES);
  const format = useFormatter();
  // Whether the *Clients* column is drawn (task 116.6): an advisory firm's alone. The cell reads the scopes itself,
  // so only the arm's presence is a dependency here — a changed scope re-renders the cells, not the columns.
  const { firm } = useAccess();
  const firmColumns = firm.arm !== FIRM_ARM.NOT_FIRM;

  // Memoised on the two things that can actually change it, both locale-bound. Without it the
  // array is a new object every render and `DataTable` re-renders its whole body on any state
  // change in the provider. **The clock was the third until task 131** — the standing is the
  // server's now, so this hook no longer depends on when it ran.
  return useMemo(
    () => [
      {
        key: ACCESS_COLUMN.PERSON,
        header: t('columns.person'),
        sortable: true,
        // **Sorted by what this cell leads with, which is the server's business rather than this
        // file's.** `ORDER BY` runs over the same derived column the row carries (task 140), so
        // ascending here means ascending by the name a reader sees — the defect the `standing`
        // column already records one row down, where a value drawn in the browser and filtered in
        // the database would be two evaluations of one fact.
        cell: (row: AccessRow) => <PersonCell row={row} />,
      },
      {
        key: ACCESS_COLUMN.ROLE,
        header: t('columns.role'),
        sortable: true,
        cell: (row: AccessRow) => <RoleCell row={row} />,
      },
      // Which clients each person may enter (task 116.6; `design_spec.md` S-16's firm half). Not sortable: the order is
      // the server's, and nothing it orders by is the scope.
      ...(firmColumns
        ? [
            {
              key: ACCESS_COLUMN.CLIENTS,
              header: t('columns.clients'),
              cell: (row: AccessRow) => <ClientsCell row={row} />,
            },
          ]
        : []),
      {
        key: ACCESS_COLUMN.STANDING,
        header: t('columns.standing'),
        sortable: true,
        // The server derived it, in the statement that filtered on it (task 131). Reading it off
        // the row is what makes "admitted as invited" and "drawn as invited" the same fact rather
        // than two evaluations that agree most of the time.
        cell: (row: AccessRow) => <StandingCell row={row} />,
      },
      {
        key: ACCESS_COLUMN.ACTIVITY,
        header: t('columns.activity'),
        sortable: true,
        cell: (row: AccessRow) => activityText({ row, t, format }),
      },
      {
        key: ACCESS_COLUMN.ACTIONS,
        header: t('columns.actions'),
        // End-aligned, as the console's action columns are: the header and the cells move together,
        // and `.rowActions` carries the other half — a flex box ignores its cell's `text-align`.
        align: COLUMN_ALIGN.END,
        cell: (row: AccessRow) => <RowActions row={row} />,
      },
    ],
    [firmColumns, format, t],
  );
}

/**
 * One column, three sentences — and which one depends on what the row *is*, not on a null.
 *
 * A member who has never signed in gets a sentence rather than a dash: "not signed in yet" is a
 * fact about a person, where an em-dash is a fact about the data. An invitation has no activity at
 * all, so the column says what did happen to it — sent, or lapsed.
 */
function activityText({
  row,
  t,
  format,
}: {
  readonly row: AccessRow;
  readonly t: ReturnType<typeof useTranslations<'organization.access'>>;
  readonly format: ReturnType<typeof useFormatter>;
}): string {
  if (row.kind === ACCESS_ROW_KIND.MEMBER) {
    return row.lastActiveAt === null
      ? t('activity.never')
      : t('activity.lastActive', { date: format.dateTime(row.lastActiveAt, 'short') });
  }
  return row.standing === ACCESS_STANDING.INVITATION_EXPIRED
    ? t('activity.expiredOn', { date: format.dateTime(row.expiresAt, 'short') })
    : t('activity.invited', { date: format.dateTime(row.issuedAt, 'short') });
}
