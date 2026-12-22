import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ROUTES } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';
import { RequestPage } from '@/shared/request-page';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';

/**
 * S-41's frame (tasks 118.1, 293): *← Back* and *Clients › Ask a client for access*, the title and what the page is for
 * — S-40 its one way back (`design_spec.md` S-41). The section's and the loading state's, so nothing moves when the form
 * arrives.
 */
export function RequestAccessFrame({ children }: { readonly children: ReactNode }) {
  const t = useTranslations(REQUEST_ACCESS_MESSAGES);
  const tRoster = useTranslations(ROSTER_MESSAGES);
  return (
    <RequestPage
      bar={
        <PageBackBar
          back={{ href: ROUTES.CLIENTS, label: t('back') }}
          trail={[{ href: ROUTES.CLIENTS, label: tRoster('title') }]}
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
