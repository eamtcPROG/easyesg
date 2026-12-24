'use client';

import { ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { failureNotice } from '@/lib/notice';
import { APPEARANCE_MESSAGES } from './appearance-messages';
import { useAppearance } from './appearance-provider';
import styles from './appearance.module.css';

/**
 * An appearance that could not be kept, said below the band (task 288; NFR-79) — where a refused organization switch is
 * said, and for its reason: the menu or the drawer that made the choice may have closed by the time the api answers.
 * Dismissed by the failure rather than by the notice built from it, as there.
 */
export function AppearanceNotice() {
  const { failure } = useAppearance();
  const t = useTranslations(APPEARANCE_MESSAGES);
  const tForms = useTranslations('forms');
  const [shown, dismiss] = useDismissible(failure);
  if (shown === null) return null;

  const notice = failureNotice({
    outcome: shown,
    unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
  });
  return (
    <div className={styles.notice}>
      <ExpiringCallout
        intent={notice.intent}
        title={notice.title}
        action={notice.action}
        dismissLabel={tForms('closeMessage')}
        onDismiss={dismiss}
      >
        {notice.body}
      </ExpiringCallout>
    </div>
  );
}
