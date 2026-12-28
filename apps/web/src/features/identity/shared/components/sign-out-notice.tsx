'use client';

import { ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { failureNotice } from '@/lib/notice';
import styles from '../styles/sign-out.module.css';
import { useSignOut } from './sign-out-provider';

/**
 * A sign-out that never arrived, said below the band (task 311; NFR-79) — where a refused organization switch is said,
 * and for its reason: the menu or the drawer that asked has closed by the time it is known. **It says the reader is still
 * signed in**, which on a shared computer is the part that matters. Dismissed by the failure rather than by the notice
 * built from it, as there.
 *
 * **In `identity/shared/components/` beside the provider it reads**: the frame draws both, and the frame is no one
 * screen's.
 */
export function SignOutNotice() {
  const { failure } = useSignOut();
  const t = useTranslations('chrome.signOut.unreachable');
  const tForms = useTranslations('forms');
  const [shown, dismiss] = useDismissible(failure);
  if (shown === null) return null;

  const notice = failureNotice({ outcome: shown, unreachable: { title: t('title'), body: t('body') } });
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
