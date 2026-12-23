import type { TaxonomyConsole } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { AdoptionForm } from '../form/adoption-form';
import { AdoptionSchedule } from '../schedule/adoption-schedule';
import { ADOPTION_MESSAGES } from '../shared/adoption-messages';

/**
 * FR-66's adoption schedule on A-04 (task 67.6; 182/52): which version, with which template release, a period starting
 * on each day pins — the schedule as it stands, then the form that adds a window to it. **Only forward**: a new window
 * opens on a day after today and after the open window's start, and its compensation is another adoption — never an edit
 * of the past, which reports already pin (UX-123's documented compensation).
 */
export function AdoptionRegion({ console }: { readonly console: TaxonomyConsole }) {
  const t = useTranslations(ADOPTION_MESSAGES);

  return (
    <ScreenCard id="taxonomy-adoption" title={t('title')} description={t('lede')}>
      <ScreenCardTable>
        <AdoptionSchedule adoption={console.adoption} />
      </ScreenCardTable>
      <ScreenCardBody>
        <AdoptionForm console={console} />
      </ScreenCardBody>
    </ScreenCard>
  );
}
