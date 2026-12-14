'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/** A search or a facet that matched no client (§8.1's *empty — filtered*), with the way back to the whole roster. */
export function MonitorRosterNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${MONITOR_ROSTER_MESSAGES}.empty.filtered`);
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
