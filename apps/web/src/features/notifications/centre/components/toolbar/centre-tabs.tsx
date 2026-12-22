import { BADGE_TONE, ViewTabs } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { NOTICE_LIST_MESSAGES } from '../../../shared/components/notice-messages';
import { NOTICE_SHOW } from '../../../shared/tools/notice-list-query';
import { centreViewQuery, type CentreView } from '../../tools/centre-view';

/**
 * *Unread* and *All* (task 50.2.1; §12.5.6's task-50.2 row (4)) — S-26's two views, as tabs since task 289, the unread
 * one carrying how many there are.
 *
 * **Links, not a toggle**: each view is its own address (UX-4), so the choice survives a reload and Back moves it.
 * Choosing either keeps the category and the order and starts again at its first page — staying on page 3 of a list that
 * just became one page long would show nothing and read as *nothing matches*.
 */
export async function CentreTabs({ view, unread }: { readonly view: CentreView; readonly unread: number }) {
  const t = await getTranslations(NOTICE_LIST_MESSAGES);
  const href = (show: CentreView['show']) =>
    withQuery(ROUTES.NOTIFICATIONS, centreViewQuery({ ...view, show, page: 1 }));

  return (
    <ViewTabs
      linkComponent={Link}
      label={t('show.label')}
      current={view.show}
      tabs={[
        {
          key: NOTICE_SHOW.UNREAD,
          href: href(NOTICE_SHOW.UNREAD),
          name: t('show.unreadUncounted'),
          badge:
            unread === 0
              ? undefined
              : { tone: BADGE_TONE.QUIET, count: unread, label: t('unreadCount', { count: unread }) },
        },
        { key: NOTICE_SHOW.ALL, href: href(NOTICE_SHOW.ALL), name: t('show.all') },
      ]}
    />
  );
}
