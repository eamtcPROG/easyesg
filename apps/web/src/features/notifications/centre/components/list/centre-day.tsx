import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDayOf } from '@/lib/legal-date';
import { NotificationItem } from '../../../shared/components/notification-item';
import { NOTICE_DAY, type NoticeDay } from '../../tools/notice-days';
import { CENTRE_MESSAGES } from '../shared/centre-messages';
import styles from '../styles/centre.module.css';
import { NoticeControls } from './notice-controls';

/**
 * One day of S-26's list (task 289): the day as its heading — *Today* and *Yesterday* in words, any other by its date —
 * and the notices that arrived on it, each saying its time alone since the heading above has said the day.
 *
 * **Both are worded here, on the server**: which day a notice belongs to depends on the clock, and computed in the
 * browser too the two could disagree near midnight (`apps/web/CLAUDE.md`'s clock rule).
 */
export async function CentreDay({ day }: { readonly day: NoticeDay }) {
  const [t, format] = await Promise.all([getTranslations(`${CENTRE_MESSAGES}.day`), getFormatter()]);
  const headingId = `notices-${day.date}`;

  return (
    <>
      <h2 id={headingId} className={styles.day}>
        {day.kind === NOTICE_DAY.EARLIER ? format.dateTime(calendarDayOf(day.date), 'calendar') : t(day.kind)}
      </h2>
      <ul className={styles.notices} aria-labelledby={headingId}>
        {day.notices.map((notice) => (
          <li key={notice.id} className={styles.row}>
            <NotificationItem
              notice={notice}
              received={format.dateTime(new Date(notice.receivedAt), 'clock')}
              controls={<NoticeControls notice={{ id: notice.id, readAt: notice.readAt }} />}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
