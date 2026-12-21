import type { NotificationItem as Notice } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { noticeTitleId } from '../tools/notice-title-id';
import { NoticeIcon } from './notice-icon';
import styles from './notification-item.module.css';
import { NOTICE_MESSAGES } from './notice-messages';
import { OpenNoticeLink } from './open-notice-link';

/**
 * §11.5's Notification item — *category, subject link, read state* — built in the tenant application, the only one
 * with a centre (task 50.2.1; UX-89 as amended 14 Sep 2026; UX-62 … UX-64), and drawn as the design review drew it
 * since task 289: an icon for the category, the category and the time on one line, the title and what it says, then its
 * action at the start and the reader's own controls at the end.
 *
 * **Every notice is a link to what raised it** (UX-63, FR-162): its action words where the API sent them, *"Open
 * the findings"*, and otherwise its title. **Every part but the link may be absent**, since the API omits wording
 * nobody has written (§12.5.6's task-50.2 row (3)): no category without a name, no text without a body, and a
 * notice with no title is named by this app's own word for one rather than by nothing.
 *
 * **Read state is not colour alone** (UX-102): an unread notice carries the dot and a stronger title, and the word
 * *unread* for assistive technology.
 *
 * **The icon stands where the notice has room for it** — beside the list on a wide screen, and neither on a phone nor
 * in the bell's panel, both of which are narrower than the words need. Asked of the notice's own box, so one component
 * serves both surfaces and neither says which it is.
 *
 * Directive-free on purpose: S-26's list renders it on the server and the panel (task 50.2.2) inside a Client
 * Component — both are legal for a component with no hook of the browser's.
 *
 * **In `shared/` on one test: is it read by more than one surface?** S-26's list and the panel.
 *
 * States (§8.1, the applicable subset): unread · read · parts absent. Its controls arrive as a slot, so S-26's list
 * offers *mark read* and *dismiss* where the panel, as its artboard draws it, offers none.
 */
export function NotificationItem({
  notice,
  received,
  controls,
}: {
  readonly notice: Notice;
  /** When it reached the reader, in words — the panel's day and time, or the time alone under a day's own heading. */
  readonly received: string;
  readonly controls?: ReactNode;
}) {
  const t = useTranslations(NOTICE_MESSAGES);
  const unread = notice.readAt === null;
  const title = notice.title ?? t('untitled');
  const titleId = noticeTitleId(notice.id);
  // What the two links read, and nothing else — one object, so the wire carries it once for both.
  const link = { id: notice.id, readAt: notice.readAt, deepLink: notice.deepLink };

  return (
    <article className={styles.notice} aria-labelledby={titleId} data-unread={unread ? '' : undefined}>
      <div className={styles.layout}>
        <span className={styles.disc} aria-hidden="true">
          <NoticeIcon category={notice.categoryKey} className={styles.icon} />
        </span>
        <div className={styles.content}>
          <div className={styles.top}>
            {notice.categoryName === undefined ? null : <p className={styles.category}>{notice.categoryName}</p>}
            <p className={styles.when}>
              {unread ? (
                <>
                  <span className={styles.dot} aria-hidden="true" />
                  <span className={styles.assistive}>{t('unread')}</span>
                </>
              ) : null}
              <time dateTime={new Date(notice.receivedAt).toISOString()}>{received}</time>
            </p>
          </div>
          <h3 className={styles.title}>
            {notice.actionLabel === undefined ? (
              <OpenNoticeLink id={titleId} className={styles.titleLink} notice={link}>
                {title}
              </OpenNoticeLink>
            ) : (
              <span id={titleId}>{title}</span>
            )}
          </h3>
          {notice.body === undefined ? null : <p className={styles.body}>{notice.body}</p>}
          {notice.actionLabel === undefined && controls === undefined ? null : (
            <div className={styles.acts}>
              {notice.actionLabel === undefined ? null : (
                <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
                  <OpenNoticeLink notice={link} describedBy={titleId}>
                    {notice.actionLabel}
                    <ChevronRight className={styles.chevron} aria-hidden="true" />
                  </OpenNoticeLink>
                </Button>
              )}
              {controls}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
