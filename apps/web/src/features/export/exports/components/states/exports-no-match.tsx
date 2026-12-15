'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';

/** A format or a language the report has no export in (§8.1's *empty — filtered*), with the way back to all of them. */
export function ExportsNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${EXPORTS_MESSAGES}.history.empty.filtered`);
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
