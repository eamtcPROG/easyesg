'use client';

import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/**
 * S-13 before any entity (§8.1's *empty — first use*). §4.6: an Index "always has an empty state that teaches", and
 * teaching means naming the object and offering the one action that creates it.
 */
export function EntitiesFirstUse() {
  const t = useTranslations(`${ENTITIES_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild>
          <Link href={ROUTES.ENTITY_NEW}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
