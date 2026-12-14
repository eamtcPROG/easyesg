'use client';

import { EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/** An officer's roster with no client assigned to them: nothing on this screen assigns one, so the body names who does. */
export function MonitorRosterNoneAssigned() {
  const t = useTranslations(`${MONITOR_ROSTER_MESSAGES}.empty.officer`);
  return (
    <EmptyState title={t('title')} action={null}>
      {t('body')}
    </EmptyState>
  );
}
