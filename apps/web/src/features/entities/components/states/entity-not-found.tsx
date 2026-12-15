import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/**
 * S-13's record with no entity to show. **Not found and unreachable are one arm, and the copy names the likelier
 * cause.** RLS makes "another organization's entity" and "no such entity" indistinguishable by design, so a 404 and a
 * refusal arrive the same way; telling the reader the address leads to no entity of *this* organization is true in every
 * case that reaches it.
 */
export async function EntityNotFound() {
  const t = await getTranslations(`${ENTITIES_MESSAGES}.error.notFound`);
  return (
    <Callout
      intent={CALLOUT_INTENT.ERROR}
      title={t('title')}
      action={
        <TextLink asChild>
          <Link href={ROUTES.ENTITIES}>{t('action')}</Link>
        </TextLink>
      }
    >
      {t('body')}
    </Callout>
  );
}
