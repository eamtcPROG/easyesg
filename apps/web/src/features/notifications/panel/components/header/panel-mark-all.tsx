'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { RecordNotice } from '@/shared/record-notice';
import { markAllNotificationsReadAction } from '../../../shared/actions/actions';
import { NOTICE_LIST_MESSAGES } from '../../../shared/components/notice-messages';
import { useNoticeAction } from '../../../shared/components/use-notice-action';
import styles from '../styles/panel.module.css';

/**
 * *Mark all as read* in the panel's heading (task 50.2.2; §12.5.6's task-50.2 row (2)) — every notice the unread count
 * counts, for this reader alone, and its refusal beneath it when there is one. S-26's toolbar has its own, whose refusal
 * stands under the whole row.
 *
 * **No confirmation**: marking read takes nothing away — each notice stays in the centre under *All*, with the time
 * it was marked — and a question before an action that loses nothing is a question for nothing. Every notification
 * query is invalidated after it (`use-notice-action.ts`), so the band's count and the panel's list redraw at once.
 */
export function PanelMarkAll() {
  const t = useTranslations(NOTICE_LIST_MESSAGES);
  const { pending, refusal, run } = useNoticeAction();

  return (
    <div className={styles.markAll}>
      <Button
        type="button"
        variant={BUTTON_VARIANT.SUBTLE}
        busy={pending}
        onClick={() => run(() => markAllNotificationsReadAction())}
      >
        {t('markAll')}
      </Button>
      <RecordNotice notice={refusal} />
    </div>
  );
}
