import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readRosterView, applyRosterView } from '@/lib/relationship-roster';
import { isMonitor, mayAdminister, readActiveMembership } from '@/server/data/memberships';
import { readMonitorRoster } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { MONITOR_ROSTER_MESSAGES } from '../../shared/monitor-roster-messages';
import { MonitorRosterList } from './monitor-roster-list';
import styles from './monitor-roster.module.css';

/**
 * S-44's one region (task 245.3; UC-219, UC-220; `design_spec.md` S-44): the read, the heading and which of §8.1's arms
 * applies. **The roster is every member's** (`architecture.md` §12.5.6's task-245 row (12)) — the Administrator's whole,
 * an officer's limited to the clients assigned to them, the api deciding which — so the lede says which the reader holds,
 * and only the Administrator is offered *add a client* and the ending.
 *
 * **Its one refusal is an organization that is no monitor** (403), which a company's or a firm's member meets by typing
 * the address; a reader owing the choice of an organization is sent to S-37 first, as every permission arm does.
 *
 * **The reads run together** (`async-parallel`): the query string, the roster, the membership and the words.
 */
export async function MonitorRosterSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, t] = await Promise.all([
    searchParams,
    readMonitorRoster(),
    readActiveMembership(),
    getTranslations(MONITOR_ROSTER_MESSAGES),
  ]);
  const administrator = isMonitor(membership) && mayAdminister(membership);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    // The body says whose screen this is; a company's or a firm's work is elsewhere, and nothing here leads there.
    body = (
      <Callout intent={CALLOUT_INTENT.WARNING} title={t('error.notMonitor.title')} action={null}>
        {t('error.notMonitor.body')}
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
      <MonitorRosterList
        page={applyRosterView({ entries: read.clients, view })}
        view={view}
        administrator={administrator}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{administrator ? t('lede') : t('ledeOfficer')}</p>
      </hgroup>
      {body}
    </div>
  );
}
