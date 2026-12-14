'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';

/** A search or a source that matched no row (§8.1's *empty — filtered*), with the way back to the whole year. */
export function MonitorFiguresNoMatch({ onClearAction }: { readonly onClearAction: () => void }) {
  const t = useTranslations(`${MONITOR_FIGURES_MESSAGES}.empty.filtered`);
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
