'use client';

import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { calendarDay } from '@/lib/legal-date';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * Beside running access (task 289): its last day, set when the request was granted and changed by nothing since — there
 * is no change act (`architecture.md` §12.5.6's task-246 row (3)) — and the act that ends it.
 */
export function MonitorRecordAside({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  const format = useFormatter();
  const { openAct } = useAccess();

  return (
    <RecordAside>
      <RecordAsideSection id="monitor-last-day" heading={t('record.lastDay.heading')}>
        <p>
          {entry.expiresOn === null
            ? t('record.lastDay.none')
            : t('record.lastDay.until', { date: format.dateTime(calendarDay(entry.expiresOn), 'calendar') })}
        </p>
      </RecordAsideSection>
      <RecordAsideSection
        id="monitor-revoke"
        heading={t('record.revoke.heading')}
        action={
          <Button
            type="button"
            variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED}
            onClick={() => openAct(ACCESS_PANEL.MONITOR_REVOKE)}
          >
            {t('actions.revoke')}
          </Button>
        }
      >
        <p>{t('record.revoke.body', { monitor: entry.monitorName })}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
