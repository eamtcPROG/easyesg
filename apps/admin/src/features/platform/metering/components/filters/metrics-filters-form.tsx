import type { AdoptionMetrics, SegmentOption } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, DateField, Select } from '@easyesg/ui';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import { FilterBar } from '~/shared/filter-bar';
import type { SearchChange } from '~/shared/search-change';
import {
  ANY_SEGMENT,
  metricsFiltersFromForm,
  metricsIsFiltered,
  metricsQueryString,
  withMetricsFilters,
  type MetricsSearch,
} from '../../tools/metrics-search';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/**
 * A-06's period and segment (task 69; §12.5.6's task-69 row (5), (7)), held in the URL — the console's filter row, as
 * A-08's log draws it: two days and three segments, *Filtrați*, and while a filter is in force *Ștergeți filtrele*. The
 * days show the period read, the api's default included; a segment offers what the period's events hold, the plan
 * *no plan* alone while billing answers none. Keyed on what is read, so an uncontrolled form
 * resets when that moves and not when a view is opened.
 */
export function MetricsFiltersForm({
  metrics,
  search,
  onSearchChange,
}: {
  readonly metrics: AdoptionMetrics;
  readonly search: MetricsSearch;
  readonly onSearchChange: SearchChange<MetricsSearch>;
}) {
  const t = useTranslations(`${METRICS_MESSAGES}.filters`);
  const choices = useMemo(() => {
    const of = (options: readonly SegmentOption[]) => [
      { value: ANY_SEGMENT, label: t('any') },
      ...options.map((option) => ({ value: option.key, label: option.label })),
    ];
    return { plans: of(metrics.options.plans), locales: of(metrics.options.locales), legalForms: of(metrics.options.legalForms) };
  }, [metrics.options, t]);

  return (
    <FilterBar
      key={metricsQueryString(search)}
      label={t('region')}
      action={(data) => {
        const filters = metricsFiltersFromForm(data);
        onSearchChange((current) => withMetricsFilters(current, filters));
      }}
      actions={
        <>
          <Button type="submit" variant={BUTTON_VARIANT.SECONDARY}>
            {t('submit')}
          </Button>
          {metricsIsFiltered(search) ? (
            <Button type="button" variant={BUTTON_VARIANT.SUBTLE} onClick={() => onSearchChange((current) => withMetricsFilters(current, {}))}>
              {t('clear')}
            </Button>
          ) : null}
        </>
      }
    >
      <DateField name="from" label={t('from')} defaultValue={metrics.period.from} />
      <DateField name="to" label={t('to')} defaultValue={metrics.period.to} />
      <Select name="plan" label={t('plan')} options={choices.plans} defaultValue={search.plan ?? ANY_SEGMENT} />
      <Select name="locale" label={t('locale')} options={choices.locales} defaultValue={search.locale ?? ANY_SEGMENT} />
      <Select name="legalForm" label={t('legalForm')} options={choices.legalForms} defaultValue={search.legalForm ?? ANY_SEGMENT} />
    </FilterBar>
  );
}
