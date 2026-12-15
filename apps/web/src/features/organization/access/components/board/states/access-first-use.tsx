'use client';

import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_MESSAGES } from '../../shared/access-messages';

/**
 * S-16 with nobody but its reader (§8.1's *empty — first use*), told to invite a colleague. The filter row's button opens
 * the same dialogue; this is the one a reader with no colleagues is looking at when they learn they need it.
 */
export function AccessFirstUse({ onInviteAction }: { readonly onInviteAction: () => void }) {
  const t = useTranslations(ACCESS_MESSAGES);
  return (
    <EmptyState title={t('empty.firstUse.title')} action={<Button onClick={onInviteAction}>{t('invite.open')}</Button>}>
      {t('empty.firstUse.body')}
    </EmptyState>
  );
}
