'use client';

import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REQUEST_PANEL } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * S-46 before any request (§8.1's *empty — first use*), where a client's access is granted and there is somebody to ask:
 * its one step opens the filter row's own dialogue.
 */
export function MonitorRequestsFirstUse() {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  const { openPanel } = useRequestPanel();
  return (
    <EmptyState
      title={t('empty.firstUse.title')}
      action={<Button onClick={() => openPanel({ panel: REQUEST_PANEL.ASK })}>{t('ask')}</Button>}
    >
      {t('empty.firstUse.body')}
    </EmptyState>
  );
}
