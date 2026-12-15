import { SegmentedControl } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { SUPPORT_VIEW, withSupportView, type SupportRequestsSearch } from '../../tools/support-requests-search';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

const VIEWS = Object.values(SUPPORT_VIEW);

/**
 * Which of A-22's two lists is open (task 196): the screen's first control, held in the address. Both are always
 * offered — a list an operator may not read answers with its own refusal, so the choice never differs from one operator
 * to the next.
 */
export function SupportViewSwitch({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  const t = useTranslations(`${SUPPORT_REQUESTS_MESSAGES}.views`);
  return (
    <div className="flex">
      <SegmentedControl
        label={t('label')}
        options={VIEWS.map((view) => ({ value: view, label: t(view) }))}
        value={search.view ?? SUPPORT_VIEW.REQUESTS}
        onValueChange={(view) => onSearchChange((current) => withSupportView(current, view))}
      />
    </div>
  );
}
