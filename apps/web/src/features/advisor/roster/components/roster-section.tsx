import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { isFirm, readActiveMembership } from '@/server/data/memberships';
import { readRoster } from '@/server/data/advisor-workspace';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { ClientCounter } from '../../shared/client-counter';
import { applyRosterView, readRosterView } from '@/lib/relationship-roster';
import { RosterList } from './roster-list';
import { ROSTER_MESSAGES } from '../../shared/roster-messages';
import styles from './roster.module.css';

/**
 * S-40's one region (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40): the read, the heading and which of
 * §8.1's arms applies. **The roster is the firm Administrator's alone** (182/144): the api refuses a staff member and an
 * organization that is no firm alike, 403, and the membership — React-`cache()`d, read by the global tier already —
 * tells the two apart, so a company's administrator who types the address learns the roster is a firm's, not that they
 * lack a role.
 *
 * **The reads run together** (`async-parallel`): the query string, the roster, the membership and the words.
 */
export async function RosterSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, t] = await Promise.all([
    searchParams,
    readRoster(),
    readActiveMembership(),
    getTranslations(ROSTER_MESSAGES),
  ]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    const arm = isFirm(membership) ? 'permission' : 'notFirm';
    body = (
      <Callout intent={CALLOUT_INTENT.WARNING} title={t(`error.${arm}.title`)} action={null}>
        {t(`error.${arm}.body`)}
      </Callout>
    );
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = (
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('error.unreachable.title')} action={null}>
        {t('error.unreachable.body')}
      </Callout>
    );
  } else {
    const view = readRosterView(query);
    body = (
      <RosterList
        page={applyRosterView({ entries: read.roster.entries, view })}
        view={view}
        counter={<ClientCounter quota={read.roster.quota} />}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      {body}
    </div>
  );
}
