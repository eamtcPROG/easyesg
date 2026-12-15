'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';

/** A search or a facet that matched no report (§8.1's *empty — filtered*), with the way back to every report. */
export function ReportsNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${REPORTS_MESSAGES}.empty.filtered`);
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
