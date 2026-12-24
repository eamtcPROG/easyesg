'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { AccessDialog } from '../../shared/access-dialog';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * A review whose request no longer waits (task 119): answered or withdrawn since the page was read, or an address naming
 * no request here. Said in one sentence with the way back — closing shows the list as it is now — rather than a form the
 * api would refuse.
 */
export function AdvisorGone() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.review`);
  return (
    <AccessDialog panel={ACCESS_PANEL.REVIEW} title={t('headingAnyone')}>
      <p className="t-body">{t('gone')}</p>
    </AccessDialog>
  );
}
