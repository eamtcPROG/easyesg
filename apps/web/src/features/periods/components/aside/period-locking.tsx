'use client';

import { Button, BUTTON_VARIANT, RecordAsideSection } from '@easyesg/ui';
import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * *Locking* (UC-57, FR-22): the act beside the sentence that says what it does, away from the form's own save because it
 * is not one (UX-71). It opens the dialogue that asks; it locks nothing itself.
 */
export function PeriodLocking({ onLockRequestedAction }: { readonly onLockRequestedAction: () => void }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.lock`);

  return (
    <RecordAsideSection
      id="period-locking"
      heading={t('panelTitle')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED} onClick={onLockRequestedAction}>
          <Lock aria-hidden="true" size={16} />
          {t('action')}
        </Button>
      }
    >
      <p>{t('panelBody')}</p>
    </RecordAsideSection>
  );
}
