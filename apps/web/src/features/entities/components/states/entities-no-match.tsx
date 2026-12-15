'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/** A standing that matched no entity (§8.1's *empty — filtered*), with the way back to every one of them. */
export function EntitiesNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${ENTITIES_MESSAGES}.empty.filtered`);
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
