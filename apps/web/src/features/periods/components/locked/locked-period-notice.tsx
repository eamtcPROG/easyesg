'use client';

import { Button, BUTTON_VARIANT, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * Why nothing on the record can be changed, and the way through (UX-13; FR-22 as amended). **The lock is not a role
 * gate**, so this never says *you may not* to an administrator: it says the period is locked, for everyone, and that
 * reopening it is what a correction takes.
 */
export function LockedPeriodNotice({ onReopenRequestedAction }: { readonly onReopenRequestedAction: () => void }) {
  const t = useTranslations(PERIODS_MESSAGES);

  return (
    <Callout
      intent={CALLOUT_INTENT.INFO}
      title={t('locked.title')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onReopenRequestedAction}>
          {t('reopen.action')}
        </Button>
      }
    >
      {t('locked.body')}
    </Callout>
  );
}
