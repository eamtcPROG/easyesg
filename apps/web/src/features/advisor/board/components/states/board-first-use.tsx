'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { BOARD_MESSAGES } from '../shared/board-messages';

/** S-42 for a firm no client has granted yet (§8.1's *empty — first use*): the step is the roster, where one is asked. */
export function BoardFirstUse() {
  const t = useTranslations(`${BOARD_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={ROUTES.CLIENTS}>{t('roster')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
