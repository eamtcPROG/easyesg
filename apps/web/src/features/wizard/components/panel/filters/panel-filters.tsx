import { SegmentedControl } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PANEL_FILTER, type PanelFilter, type PanelFindings } from '../../../tools/panel-findings';
import { PANEL_MESSAGES } from '../shared/panel-messages';

/**
 * The artboard's *All · Must fix · Review* over S-08's findings (task 42.2) — `packages/ui`'s segmented control since
 * task 265, each segment with how many it would show, the one in force chosen. **A view of the panel, not an address**:
 * which findings are shown is the reader's glance at a list, not a state anyone links to, so it is held by the section
 * rather than the URL (UX-4 names a finding's address, which 42.3 gives each row).
 */
export function PanelFilters({
  filter,
  counts,
  onChange,
}: {
  readonly filter: PanelFilter;
  readonly counts: PanelFindings['counts'];
  readonly onChange: (filter: PanelFilter) => void;
}) {
  const t = useTranslations(PANEL_MESSAGES);
  return (
    <SegmentedControl
      label={t('filters.label')}
      options={[
        { value: PANEL_FILTER.ALL, label: t('filters.all', { count: counts.all }) },
        { value: PANEL_FILTER.MUST_FIX, label: t('filters.mustFix', { count: counts.mustFix }) },
        { value: PANEL_FILTER.REVIEW, label: t('filters.review', { count: counts.review }) },
      ]}
      value={filter}
      onValueChange={onChange}
    />
  );
}
