'use client';

import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { COLUMN_ALIGN, COLUMN_SIZE, DataTable, type DataTableColumn } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { monitorAccessRoute } from '@/lib/routes';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { RelationshipChip } from '../../shared/relationship-chip';
import { RelationshipLastDayCell } from '../../shared/relationship-last-day-cell';
import { RELATIONSHIP_MESSAGES } from '../../shared/relationship-messages';
import { RelationshipNameCell } from '../../shared/relationship-name-cell';
import { RelationshipRowControl } from '../../shared/relationship-row-control';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorReportsCell } from './monitor-reports-cell';

const MONITOR_COLUMN = {
  ORGANIZATION: 'organization',
  REPORTS: 'reports',
  LAST_DAY: 'lastDay',
  STATE: 'state',
  ACTIONS: 'actions',
} as const;

type MonitorColumn = (typeof MONITOR_COLUMN)[keyof typeof MONITOR_COLUMN];

/**
 * *Monitoring*'s table (task 289), a row per monitoring organization in the api's order — waiting, granted, declined
 * (task 246.2) — and *Advisors*' arrangement: answered whole, so no pager and no sort. What differs is the second
 * column, since a monitoring organization is given no company: it asks for reports, and reads the ones named.
 */
export function MonitorTable({ entries }: { readonly entries: readonly MonitoringAccessEntry[] }) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  const tRelationship = useTranslations(RELATIONSHIP_MESSAGES);
  const { openReview } = useAccess();

  const columns = useMemo<readonly DataTableColumn<MonitoringAccessEntry, MonitorColumn>[]>(
    () => [
      {
        key: MONITOR_COLUMN.ORGANIZATION,
        header: t('columns.organization'),
        cell: (entry) => <RelationshipNameCell name={entry.monitorName} entry={entry} />,
      },
      { key: MONITOR_COLUMN.REPORTS, header: t('columns.reports'), cell: (entry) => <MonitorReportsCell entry={entry} /> },
      {
        key: MONITOR_COLUMN.LAST_DAY,
        header: tRelationship('columns.lastDay'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <RelationshipLastDayCell entry={entry} />,
      },
      {
        key: MONITOR_COLUMN.STATE,
        header: tRelationship('columns.state'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <RelationshipChip state={entry.state} />,
      },
      {
        key: MONITOR_COLUMN.ACTIONS,
        header: tRelationship('columns.actions'),
        align: COLUMN_ALIGN.END,
        size: COLUMN_SIZE.FIT,
        cell: (entry) => (
          <RelationshipRowControl
            state={entry.state}
            name={entry.monitorName}
            href={monitorAccessRoute({ relationshipId: entry.id })}
            onAnswerAction={() => openReview({ panel: ACCESS_PANEL.MONITOR_REVIEW, relationship: entry.id })}
          />
        ),
      },
    ],
    [openReview, t, tRelationship],
  );

  return <DataTable caption={t('caption')} columns={columns} rows={entries} rowKey={(entry) => entry.id} />;
}
