'use client';

import type { ClientAccessEntry } from '@easyesg/contracts';
import { COLUMN_ALIGN, COLUMN_SIZE, DataTable, type DataTableColumn } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { advisorAccessRoute } from '@/lib/routes';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { RelationshipChip } from '../../shared/relationship-chip';
import { RelationshipLastDayCell } from '../../shared/relationship-last-day-cell';
import { RELATIONSHIP_MESSAGES } from '../../shared/relationship-messages';
import { RelationshipNameCell } from '../../shared/relationship-name-cell';
import { RelationshipRowControl } from '../../shared/relationship-row-control';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { AdvisorCompaniesCell } from './advisor-companies-cell';

const ADVISOR_COLUMN = {
  FIRM: 'firm',
  COMPANIES: 'companies',
  LAST_DAY: 'lastDay',
  STATE: 'state',
  ACTIONS: 'actions',
} as const;

type AdvisorColumn = (typeof ADVISOR_COLUMN)[keyof typeof ADVISOR_COLUMN];

/**
 * *Advisors*' table (task 289), a row per firm in the api's order: waiting first, then granted, then declined (task
 * 119.2). **Answered whole, with no pager** — a firm's number here is a handful — so no column sorts and the order the
 * api gives is the order that matters.
 */
export function AdvisorTable({ entries }: { readonly entries: readonly ClientAccessEntry[] }) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const tRelationship = useTranslations(RELATIONSHIP_MESSAGES);
  const { openReview } = useAccess();

  const columns = useMemo<readonly DataTableColumn<ClientAccessEntry, AdvisorColumn>[]>(
    () => [
      {
        key: ADVISOR_COLUMN.FIRM,
        header: t('columns.firm'),
        cell: (entry) => <RelationshipNameCell name={entry.firmName} entry={entry} />,
      },
      { key: ADVISOR_COLUMN.COMPANIES, header: t('columns.companies'), cell: (entry) => <AdvisorCompaniesCell entry={entry} /> },
      {
        key: ADVISOR_COLUMN.LAST_DAY,
        header: tRelationship('columns.lastDay'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <RelationshipLastDayCell entry={entry} />,
      },
      {
        key: ADVISOR_COLUMN.STATE,
        header: tRelationship('columns.state'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <RelationshipChip state={entry.state} />,
      },
      {
        key: ADVISOR_COLUMN.ACTIONS,
        header: tRelationship('columns.actions'),
        align: COLUMN_ALIGN.END,
        size: COLUMN_SIZE.FIT,
        cell: (entry) => (
          <RelationshipRowControl
            state={entry.state}
            name={entry.firmName}
            href={advisorAccessRoute({ relationshipId: entry.id })}
            onAnswerAction={() => openReview({ panel: ACCESS_PANEL.REVIEW, relationship: entry.id })}
          />
        ),
      },
    ],
    [openReview, t, tRelationship],
  );

  return <DataTable caption={t('caption')} columns={columns} rows={entries} rowKey={(entry) => entry.id} />;
}
