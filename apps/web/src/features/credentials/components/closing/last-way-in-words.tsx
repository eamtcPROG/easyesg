'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { providerLabel } from '@/features/identity/social/tools/social';
import { LAST_WAY_IN, type LastWayIn } from '../../tools/last-way-in';
import { LAST_WAY_IN_MESSAGES } from '../shared/credentials-messages';

/** The closing note's sentence, one per way in that cannot be removed — text alone, in the note's own paragraph. */
export function LastWayInWords({ way }: { readonly way: LastWayIn }) {
  const t = useTranslations(LAST_WAY_IN_MESSAGES);
  const format = useFormatter();

  switch (way.kind) {
    case LAST_WAY_IN.PASSWORD_ONLY:
      return t('passwordOnly');
    case LAST_WAY_IN.PASSWORD_AND_PROVIDERS:
      return t('passwordAndProviders', {
        providers: format.list(way.providers.map(providerLabel), 'enumeration'),
      });
    case LAST_WAY_IN.LAST_PROVIDER:
      return t('lastProvider', { provider: providerLabel(way.provider) });
    case LAST_WAY_IN.PROVIDERS_ONLY:
      return t('providersOnly');
  }
}
