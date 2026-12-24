'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { AccessDialog } from '../../shared/access-dialog';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/** The dialogues about one request, and where each one's words are: the naming and its end share theirs. */
const WORDS = {
  [ACCESS_PANEL.MONITOR_REVIEW]: 'review',
  [ACCESS_PANEL.MONITOR_NAME]: 'nameDialog',
  [ACCESS_PANEL.MONITOR_UNNAME]: 'nameDialog',
} as const;

/**
 * A review whose request no longer waits (task 246.2), or a naming whose report request is no longer open (task 247):
 * answered or withdrawn since the page was read, or an address naming nothing here. Said in one sentence with the way
 * back, rather than a form the api would refuse — the advisor's rule.
 */
export function MonitorGone({ panel }: { readonly panel: keyof typeof WORDS }) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.${WORDS[panel]}`);
  return (
    <AccessDialog panel={panel} title={t('headingAnyone')}>
      <p className="t-body">{t('gone')}</p>
    </AccessDialog>
  );
}
