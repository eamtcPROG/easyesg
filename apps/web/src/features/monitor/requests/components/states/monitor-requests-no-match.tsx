'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';

/** A search or a facet that matched no request (§8.1's *empty — filtered*), with the way back to them all. */
export function MonitorRequestsNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.empty.filtered`);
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
