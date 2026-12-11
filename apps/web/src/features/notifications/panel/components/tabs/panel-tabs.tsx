'use client';

import { SegmentedControl } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { NOTICE_LIST_MESSAGES } from '../../../shared/components/notice-messages';
import { NOTICE_SHOW, type NoticeShow } from '../../../shared/tools/notice-list-query';
import styles from '../styles/panel.module.css';

/**
 * The panel's two views, *Unread · n* and *All* (task 50.2.2) — the same two as S-26's tabs and in the same words, but
 * **a choice here rather than links**: the panel's view is its own state, so since task 265 it is `packages/ui`'s
 * segmented control, the view shown the one chosen. The count is left out while it is unknown, rather than drawn as a
 * zero it cannot vouch for.
 */
export function PanelTabs({
  show,
  unread,
  onShow,
}: {
  readonly show: NoticeShow;
  readonly unread: number | null;
  readonly onShow: (show: NoticeShow) => void;
}) {
  const t = useTranslations(`${NOTICE_LIST_MESSAGES}.show`);

  return (
    <div className={styles.tabs}>
      <SegmentedControl
        label={t('label')}
        options={[
          { value: NOTICE_SHOW.UNREAD, label: unread === null ? t('unreadUncounted') : t('unread', { count: unread }) },
          { value: NOTICE_SHOW.ALL, label: t('all') },
        ]}
        value={show}
        onValueChange={onShow}
      />
    </div>
  );
}
