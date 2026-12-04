'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { AccessDialog } from '../../shared/access-dialog';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/** The dialogues an entry opens; each one's words sit under its own panel's name. */
type EntryPanel = typeof ACCESS_PANEL.REVIEW | typeof ACCESS_PANEL.CHANGE | typeof ACCESS_PANEL.REVOKE;

/**
 * A review, a change or a revocation whose entry is no longer in the state that dialogue acts on (task 119): answered,
 * withdrawn, revoked or expired since the page was read, or an address naming no entry here. Said in one sentence with
 * the way back — closing shows the region as it is now — rather than a form the api would refuse.
 */
export function AdvisorGone({ panel }: { readonly panel: EntryPanel }) {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.${panel}`);
  return (
    <AccessDialog panel={panel} title={panel === ACCESS_PANEL.REVOKE ? t('title') : t('headingAnyone')}>
      <p className="t-body">{t('gone')}</p>
    </AccessDialog>
  );
}
