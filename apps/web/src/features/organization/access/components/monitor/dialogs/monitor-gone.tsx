'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { AccessDialog } from '../../shared/access-dialog';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * A review or a revocation whose entry is no longer in the state that dialogue acts on (task 246.2): answered,
 * withdrawn, revoked or expired since the page was read, or an address naming no entry here. Said in one sentence with
 * the way back, rather than a form the api would refuse — the advisor's rule.
 */
export function MonitorGone({
  panel,
}: {
  readonly panel: typeof ACCESS_PANEL.MONITOR_REVIEW | typeof ACCESS_PANEL.MONITOR_REVOKE;
}) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  return panel === ACCESS_PANEL.MONITOR_REVIEW ? (
    <AccessDialog panel={panel} title={t('review.headingAnyone')}>
      <p className="t-body">{t('review.gone')}</p>
    </AccessDialog>
  ) : (
    <AccessDialog panel={panel} title={t('revoke.title')}>
      <p className="t-body">{t('revoke.gone')}</p>
    </AccessDialog>
  );
}
