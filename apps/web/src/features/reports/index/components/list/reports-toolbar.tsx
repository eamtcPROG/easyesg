'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { mayWrite } from '@/lib/membership';
import { ROUTES } from '@/lib/routes';
import {
  REPORT_FILTER_ANY,
  REPORT_STATUS_FILTERS,
  type ReportFilterOptions,
  type ReportView,
} from '../../tools/reports';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';

/**
 * S-06's toolbar (§4.6; task 288): the search, the three facets, and *new report* at the row's end — one row above the
 * list card. The action sits with the list it adds to, and only once the list has been read, so a refused or failed
 * read draws neither.
 *
 * **Absent for a view-only member**, since FR-25's *"no edit affordances"* covers the one write this screen offers. The
 * facets stay: a viewer sees the same entries, filtered the same way.
 *
 * **A link, not a button**: the creation flow is an address of its own (UX-4), so the action is a navigation.
 */
export function ReportsToolbar({
  search,
  view,
  options,
  membership,
  onViewChangeAction,
}: {
  /** The list's search form. */
  readonly search: ReactNode;
  readonly view: ReportView;
  readonly options: ReportFilterOptions;
  readonly membership: AccountMembership | null;
  readonly onViewChangeAction: (next: Partial<ReportView>) => void;
}) {
  const t = useTranslations(REPORTS_MESSAGES);

  return (
    <ListToolbar
      search={search}
      filters={
        <>
          <Select
            label={t('filter.entity')}
            value={view.entity}
            onValueChange={(next) => onViewChangeAction({ entity: next })}
            options={[
              { value: REPORT_FILTER_ANY, label: t('filter.options.anyEntity') },
              ...options.entities.map((entity) => ({ value: entity.id, label: entity.name })),
            ]}
          />
          <Select
            label={t('filter.year')}
            value={view.year}
            onValueChange={(next) => onViewChangeAction({ year: next })}
            options={[
              { value: REPORT_FILTER_ANY, label: t('filter.options.anyYear') },
              ...options.years.map((year) => ({ value: String(year), label: String(year) })),
            ]}
          />
          <Select
            label={t('filter.status')}
            value={view.status}
            onValueChange={(next) => onViewChangeAction({ status: next as ReportView['status'] })}
            options={REPORT_STATUS_FILTERS.map((option) => ({
              value: option,
              label: t(`filter.options.${option}`),
            }))}
          />
        </>
      }
      action={
        mayWrite(membership) ? (
          <Button asChild>
            <Link href={ROUTES.REPORT_NEW}>{t('add')}</Link>
          </Button>
        ) : null
      }
    />
  );
}
