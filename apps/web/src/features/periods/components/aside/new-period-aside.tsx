'use client';

import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * The create form's side column (task 288; `design_spec.md` S-14): what opening the period settles on its own, so the
 * reader does not look for a field asking for it. The stored record says what it settled on.
 */
export function NewPeriodAside() {
  const t = useTranslations(`${PERIODS_MESSAGES}.record.automatic`);

  return (
    <RecordAside>
      <RecordAsideSection id="period-automatic" heading={t('title')}>
        <p>{t('body')}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
