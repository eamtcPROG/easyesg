'use client';

import { BADGE_TONE } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { ViewTabs } from '@/shared/view-tabs';
import { ACCESS_TAB, ACCESS_TAB_HREF, accessTabOf, type AccessTab } from '../../tools/access-tabs';
import { REQUESTER, waitingFrom, type Requester, type WaitingRequest } from '../../tools/waiting-requests';
import { ACCESS_MESSAGES } from '../shared/access-messages';

/** Whose requests wait behind each tab; the other two hold none. */
const TAB_REQUESTER: Readonly<Partial<Record<AccessTab, Requester>>> = {
  [ACCESS_TAB.ADVISORS]: REQUESTER.FIRM,
  [ACCESS_TAB.MONITORING]: REQUESTER.MONITOR,
};

/**
 * S-16's four views as tabs (task 289). **In the browser, for the address**: the layout that draws it is kept while the
 * reader moves between the views, so only the address in the browser says which one they are on now.
 */
export function AccessTabs({
  tabs,
  waiting,
}: {
  readonly tabs: readonly AccessTab[];
  readonly waiting: readonly WaitingRequest[];
}) {
  const t = useTranslations(`${ACCESS_MESSAGES}.tabs`);
  const pathname = usePathname();

  return (
    <ViewTabs
      label={t('region')}
      current={accessTabOf(pathname)}
      tabs={tabs.map((tab) => {
        const requester = TAB_REQUESTER[tab];
        const count = requester === undefined ? 0 : waitingFrom({ requests: waiting, requester });
        return {
          key: tab,
          href: ACCESS_TAB_HREF[tab],
          name: t(tab),
          badge: count === 0 ? undefined : { tone: BADGE_TONE.WAITING, count, label: t('waiting', { count }) },
        };
      })}
    />
  );
}
