'use client';

import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * *Advisor access*'s partial state (task 119): the region could not be read while the people above stand — said in the
 * region alone, with a retry that reads the page again.
 */
export function AdvisorAccessUnavailable() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.unavailable`);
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
