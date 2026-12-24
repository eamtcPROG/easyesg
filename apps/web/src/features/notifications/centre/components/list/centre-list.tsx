import type { NotificationItem as Notice } from '@easyesg/contracts';
import { ListCard, type IndexPage } from '@easyesg/ui';
import { getNow, getTimeZone, getTranslations } from 'next-intl/server';
import type { CentreView } from '../../tools/centre-view';
import { noticesByDay } from '../../tools/notice-days';
import { CENTRE_MESSAGES } from '../shared/centre-messages';
import styles from '../styles/centre.module.css';
import { CentreDay } from './centre-day';
import { CentrePager } from './centre-pager';

/**
 * S-26's list — one page of the recipient's notices in a card, a group per day, and the pager at its foot
 * (tasks 50.2.1, 289; UC-165 … UC-167).
 *
 * **A list, not the Index archetype's table.** §4.6's Index is *find one among many*, and S-26 is one, but its rows
 * are §11.5's Notification item — a title, a text, a link — which a table's cells would only cut apart. So it
 * composes the archetype's parts by hand, `IndexShell`'s rule between them included: the section chooses the empty
 * state from `total` and `matched`, exactly as the shell would, and this renders only a page that has rows.
 *
 * **It ends with how long notices are kept** (task 163; §12.5.6's task-163 row (5)) — NFR-109's period, said only since
 * the worker's purge makes it true.
 */
export async function CentreList({
  page,
  view,
}: {
  readonly page: IndexPage<Notice>;
  readonly view: CentreView;
}) {
  const [t, now, timeZone] = await Promise.all([getTranslations(CENTRE_MESSAGES), getNow(), getTimeZone()]);

  return (
    <ListCard
      pager={
        <div className={styles.foot}>
          <p className={styles.retention}>{t('retention')}</p>
          <CentrePager page={page.page} matched={page.matched} view={view} />
        </div>
      }
    >
      <section aria-label={t('list')}>
        {noticesByDay({ notices: page.rows, now, timeZone }).map((day) => (
          <CentreDay key={day.date} day={day} />
        ))}
      </section>
    </ListCard>
  );
}
