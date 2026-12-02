import { getNow, getTranslations } from 'next-intl/server';
import { readSupportAccessHistory } from '@/server/data/support-access';
import type { AccessView } from '../../../tools/access';
import { SupportGrantsList } from '../list/support-grants-list';
import { SupportGrantsPager } from '../list/support-grants-pager';
import { SUPPORT_GRANTS_PER_PAGE } from '../../../tools/support-access-history';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';
import { NoSupportGrants } from '../states/no-support-grants';
import { SupportGrantsUnavailable } from '../states/support-grants-unavailable';
import styles from '../../styles/access.module.css';

/**
 * S-16's *Support access* (task 238; `design_spec.md` S-16's region; FR-79 behaviour 6 as amended) — every grant the
 * organization gave EasyESG support, an operator's request it answered and a grant it gave with its own request to
 * support, newest first, each with every read made under it.
 *
 * **A region of its own, under its own boundary**, as the reminder is: the people above do not depend on it, so they do
 * not wait on it, and a failed read is this region's partial state alone. Its page is the address's `?grants=`, apart
 * from the list's, so paging through grants keeps the people where they were.
 */
export async function SupportGrantsSection({ view }: { readonly view: AccessView }) {
  const [read, t, now] = await Promise.all([
    readSupportAccessHistory({ page: view.grants, pageSize: SUPPORT_GRANTS_PER_PAGE }),
    getTranslations(SUPPORT_GRANTS_MESSAGES),
    getNow(),
  ]);

  return (
    <section className={styles.support} aria-labelledby="support-grants-heading">
      <hgroup>
        <h2 id="support-grants-heading" className="t-heading-2">
          {t('heading')}
        </h2>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      {read === null ? (
        <SupportGrantsUnavailable />
      ) : read.items.length === 0 ? (
        <NoSupportGrants />
      ) : (
        <>
          <SupportGrantsList entries={read.items} now={now} />
          {read.total > SUPPORT_GRANTS_PER_PAGE ? <SupportGrantsPager view={view} total={read.total} /> : null}
        </>
      )}
    </section>
  );
}
