'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/** A standing that matched no period (§8.1's *empty — filtered*), with the way back to every one of them. */
export function PeriodsNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.empty.filtered`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button variant={BUTTON_VARIANT.SUBTLE} onClick={onClearAction}>
          {t('action')}
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
