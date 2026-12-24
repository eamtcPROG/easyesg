import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { RunPage } from './run-page';

/** A migration run's page while its run is not known — loading, refused or unread: titled as what it is one of. */
export function RunUnread({ children }: { readonly children: ReactNode }) {
  const t = useTranslations('platform.taxonomy.runs');
  return <RunPage title={t('title')}>{children}</RunPage>;
}
