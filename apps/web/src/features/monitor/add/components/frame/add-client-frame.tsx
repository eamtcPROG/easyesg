import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ROUTES } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';
import { RequestPage } from '@/shared/request-page';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';

/**
 * S-45's frame (tasks 245.3, 293): *← Back* and *Clients › Add a client*, the title and what the page is for — S-44 its
 * one way back, as S-41's is S-40. The section's and the loading state's, so nothing moves when the form arrives.
 */
export function AddClientFrame({ children }: { readonly children: ReactNode }) {
  const t = useTranslations(ADD_CLIENT_MESSAGES);
  const tRoster = useTranslations(MONITOR_ROSTER_MESSAGES);
  return (
    <RequestPage
      bar={
        <PageBackBar
          back={{ href: ROUTES.MONITOR_CLIENTS, label: t('back') }}
          trail={[{ href: ROUTES.MONITOR_CLIENTS, label: tRoster('title') }]}
          current={t('title')}
        />
      }
      title={t('title')}
      summary={t('lede')}
    >
      {children}
    </RequestPage>
  );
}
