'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { BOARD_MESSAGES } from '../shared/board-messages';

/** A search or a facet that matched no row (§8.1's *empty — filtered*), with the way back to the whole board. */
export function BoardNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${BOARD_MESSAGES}.empty.filtered`);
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
