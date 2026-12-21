import { PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { readActiveMembership } from '@/server/data/memberships';
import { mayAdminister } from '@/lib/membership';
import { accessTabsFor } from '../../tools/access-tabs';
import { ACCESS_MESSAGES } from '../shared/access-messages';
import styles from '../styles/access.module.css';
import { AccessTabs } from './access-tabs';
import { CountedAccessTabs } from './counted-access-tabs';

/**
 * What S-16's four views stand in (task 289): the screen's title and lede, and the tabs under them.
 *
 * **Drawn by the route's layout**, so moving between the views redraws the view alone and the tab the reader pressed
 * stays where it was. The heading waits for nothing; the tabs wait for the membership the band above already read, and
 * their numbers arrive over the same row, since a row that appeared late would push the view down.
 *
 * **No tabs for anyone but an administrator**: the four views are theirs alone (FR-56, FR-198, FR-218), and each says so
 * at its own address, so a row of four doors to that sentence would say it four times.
 */
export async function AccessFrame({ children }: { readonly children: ReactNode }) {
  const [t, membership] = await Promise.all([getTranslations(ACCESS_MESSAGES), readActiveMembership()]);
  const tabs = accessTabsFor(membership);

  return (
    <div className={styles.screen} data-sunken-ground>
      <PageHeading title={t('title')} summary={t('lede')} />
      {mayAdminister(membership) ? (
        <Suspense fallback={<AccessTabs tabs={tabs} waiting={[]} />}>
          <CountedAccessTabs tabs={tabs} />
        </Suspense>
      ) : null}
      {children}
    </div>
  );
}
