'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_MESSAGES } from '../../shared/access-messages';

/** A role or a standing nobody here holds (§8.1's *empty — filtered*), with the way back to everybody. */
export function AccessNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.empty.filtered`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button variant={BUTTON_VARIANT.SUBTLE} onClick={onClearAction}>
          {t('action')}
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
