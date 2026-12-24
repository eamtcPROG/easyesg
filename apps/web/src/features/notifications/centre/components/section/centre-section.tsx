import { ListCard, ListCardMessage, PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { CENTRE_READ, readNotificationCentre } from '@/server/data/notifications';
import { BesideAside } from '@/shared/beside-aside';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { NOTICE_ARM, noticeArm } from '../../../shared/tools/notice-arm';
import { readCentreView } from '../../tools/centre-view';
import { CentreAside } from '../aside/centre-aside';
import { CentreList } from '../list/centre-list';
import { CENTRE_MESSAGES } from '../shared/centre-messages';
import { CentreFirstUse } from '../states/centre-first-use';
import { CentreNothingInCategory } from '../states/centre-nothing-in-category';
import { CentreNothingUnread } from '../states/centre-nothing-unread';
import { CentreRefused } from '../states/centre-refused';
import { CentreUnreachable } from '../states/centre-unreachable';
import styles from '../styles/centre.module.css';
import { CentreTabs } from '../toolbar/centre-tabs';
import { CentreToolbar } from '../toolbar/centre-toolbar';

/**
 * S-26's one region: the view parsed off the address, the read it decides, and which of §8.1's arms applies (task
 * 50.2.1; UC-165 … UC-167). **It reads and chooses; every arm draws itself.**
 *
 * **Sequential, and the dependency is real**, S-16's reason: the tab and the page are the API's, so the request
 * cannot be made until the view is parsed. **The empty state is the Index archetype's choice** (`shared/tools/notice-arm.ts`), so
 * *nothing has arrived yet* and *nothing unread* stay two screens (§4.6).
 *
 * **The toolbar needs the read**, so on a refused or failed one it is not drawn: a count this screen could not read is
 * not drawn as zero, and tabs over a list it could not load would offer a choice with nothing behind it.
 *
 * **Every member reads a centre**, so a refusal here means the session acts for no organization: a choice not yet
 * made is S-37's to answer, and anything else is the permission state, with no card about a centre there is not.
 */
export async function CentreSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [t, params] = await Promise.all([getTranslations(CENTRE_MESSAGES), searchParams]);
  const view = readCentreView(params);
  const read = await readNotificationCentre(view);
  const heading = <PageHeading title={t('title')} summary={t('lede')} />;

  if (read.status === CENTRE_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    return (
      <div className={styles.screen} data-sunken-ground>
        {heading}
        <CentreRefused />
      </div>
    );
  }

  let body: ReactNode;
  if (read.status === CENTRE_READ.UNREACHABLE) {
    body = (
      <ListCard>
        <ListCardMessage>
          <CentreUnreachable />
        </ListCardMessage>
      </ListCard>
    );
  } else {
    const arm = noticeArm(read.page);
    body =
      arm === NOTICE_ARM.LIST ? (
        <CentreList page={read.page} view={view} />
      ) : (
        <ListCard>
          <ListCardMessage>
            {arm === NOTICE_ARM.FIRST_USE ? (
              <CentreFirstUse />
            ) : view.category !== null ? (
              // Task 37.3: a category chosen is the filter to clear first, whatever the read state.
              <CentreNothingInCategory view={view} />
            ) : (
              <CentreNothingUnread view={view} />
            )}
          </ListCardMessage>
        </ListCard>
      );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      {heading}
      {read.status === CENTRE_READ.READY ? (
        <CentreToolbar
          tabs={<CentreTabs view={view} unread={read.unread} />}
          view={view}
          unread={read.unread}
          categories={read.categories}
        />
      ) : null}
      <BesideAside aside={<CentreAside />}>{body}</BesideAside>
    </div>
  );
}
