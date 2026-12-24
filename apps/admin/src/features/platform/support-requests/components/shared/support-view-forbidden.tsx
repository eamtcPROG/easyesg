import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SupportViewMessages } from './support-requests-messages';

/**
 * A view's *error — permission* (tasks 239, 196): the operator's roles do not hold that view's permission. The other
 * view's own answer stands beside it, since each is judged by the api alone.
 *
 * In `components/shared/` because both views draw it, and the erasure's dialogue on its own reads.
 */
export function SupportViewForbidden({ messages }: { readonly messages: SupportViewMessages }) {
  const t = useTranslations(messages);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('forbidden.title')} action={null}>
      {t('forbidden.body')}
    </Callout>
  );
}
