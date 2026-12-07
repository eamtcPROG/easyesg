'use client';

import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * *Monitoring access*'s partial state (task 246.2): a read failed while the people above stand — said where it failed
 * alone, with a retry that reads the page again. **The entries and the record of openings are read apart**, so each
 * says its own failure; the section words both, and this draws either.
 */
export function MonitorAccessUnavailable({ title, body }: { readonly title: string; readonly body: string }) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.unavailable`);
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  return (
    <Callout
      intent={CALLOUT_INTENT.ATTENTION}
      title={title}
      action={
        <Button variant={BUTTON_VARIANT.SECONDARY} busy={retrying} onClick={() => startRetry(() => router.refresh())}>
          {t('retry')}
        </Button>
      }
    >
      {body}
    </Callout>
  );
}
