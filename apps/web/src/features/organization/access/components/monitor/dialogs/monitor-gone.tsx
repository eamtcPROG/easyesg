'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { AccessDialog } from '../../shared/access-dialog';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * A review or a revocation whose entry is no longer in the state that dialogue acts on (task 246.2): answered,
 * withdrawn, revoked or expired since the page was read, or an address naming no entry here. Said in one sentence with
 * the way back, rather than a form the api would refuse — the advisor's rule. Since task 247 a naming whose request was
 * withdrawn, or whose monitor no longer has access, the same way.
 */
export function MonitorGone({
  panel,
}: {
  readonly panel:
    | typeof ACCESS_PANEL.MONITOR_REVIEW
    | typeof ACCESS_PANEL.MONITOR_REVOKE
    | typeof ACCESS_PANEL.MONITOR_NAME
    | typeof ACCESS_PANEL.MONITOR_UNNAME;
}) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  if (panel === ACCESS_PANEL.MONITOR_NAME || panel === ACCESS_PANEL.MONITOR_UNNAME) {
    return (
      <AccessDialog panel={panel} title={t('nameDialog.headingAnyone')}>
        <p className="t-body">{t('nameDialog.gone')}</p>
      </AccessDialog>
    );
  }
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
