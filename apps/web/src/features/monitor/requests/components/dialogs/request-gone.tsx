'use client';

import { useTranslations } from 'next-intl';
import { REQUEST_PANEL } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import { RequestDialogFrame } from './request-dialog-frame';

/**
 * A change or a withdrawal whose request is not on this list (task 247.2): withdrawn, its access revoked or expired since
 * the page was read, or an address naming no request here. Said in one sentence rather than a form the api would refuse
 * — S-16's rule for a dialogue whose subject has gone.
 */
export function RequestGone({
  panel,
}: {
  readonly panel: typeof REQUEST_PANEL.CHANGE | typeof REQUEST_PANEL.WITHDRAW;
}) {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  return (
    <RequestDialogFrame panel={panel} title={t('gone.title')} failure={null}>
      <p className="t-body">{t('gone.body')}</p>
    </RequestDialogFrame>
  );
}
