'use client';

import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/**
 * *Support access*'s partial state (task 238): the region could not be read while the people above stand — said in
 * the region alone, with a retry that reads the page again.
 */
export function SupportGrantsUnavailable() {
  const t = useTranslations(`${SUPPORT_GRANTS_MESSAGES}.unavailable`);
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  return (
    <Callout
      intent={CALLOUT_INTENT.ATTENTION}
      title={t('title')}
      action={
        <Button variant={BUTTON_VARIANT.SECONDARY} busy={retrying} onClick={() => startRetry(() => router.refresh())}>
          {t('retry')}
        </Button>
      }
    >
      {t('body')}
    </Callout>
  );
}
