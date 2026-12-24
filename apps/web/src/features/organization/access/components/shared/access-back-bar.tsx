import { useTranslations } from 'next-intl';
import { ROUTES } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';
import { ACCESS_TAB, ACCESS_TAB_HREF } from '../../tools/access-tabs';
import { ACCESS_MESSAGES } from './access-messages';

/** The two views that have a page beneath them. */
export type ParentTab = typeof ACCESS_TAB.ADVISORS | typeof ACCESS_TAB.MONITORING;

/**
 * The way back from a firm's page or a monitoring organization's (task 289; UX-139): *Users & access › Advisors ›
 * Prut Consult SRL*, *Back* leading to the tab the row was on.
 *
 * In `shared/` because both pages stand under it, and so do the states drawn in their place.
 */
export function AccessBackBar({ tab, current }: { readonly tab: ParentTab; readonly current: string }) {
  const t = useTranslations(ACCESS_MESSAGES);

  return (
    <PageBackBar
      back={{ href: ACCESS_TAB_HREF[tab], label: t(`record.${tab}.back`) }}
      trail={[
        { href: ROUTES.ORGANIZATION_USERS, label: t('title') },
        { href: ACCESS_TAB_HREF[tab], label: t(`tabs.${tab}`) },
      ]}
      current={current}
    />
  );
}
