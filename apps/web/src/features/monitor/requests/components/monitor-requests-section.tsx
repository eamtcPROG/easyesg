import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readReportRequests } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { askableClients, readRequestsView } from '../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from './monitor-requests-messages';
import { MonitorRequestsList } from './monitor-requests-list';
import styles from './monitor-requests.module.css';

/**
 * S-46's one region (task 247.2; FR-221; UC-225, UC-226; `design_spec.md` S-46): the read, the heading and which of
 * §8.1's arms applies. **Every member acts** — the Administrator on every client, an officer on their assigned clients,
 * the api cutting both the list and the clients an ask may name (`architecture.md` §12.5.6's task-247 row (d)) — so no
 * role is read here. **Its one refusal is an organization that is no monitor** (403), S-44's.
 *
 * **The reads run together** (`async-parallel`): the query string, the requests with the clients, and the words.
 */
export async function MonitorRequestsSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, t] = await Promise.all([
    searchParams,
    readReportRequests(),
    getTranslations(MONITOR_REQUESTS_MESSAGES),
  ]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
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
    body = (
      <MonitorRequestsList requests={read.requests} clients={askableClients(read.clients)} view={readRequestsView(query)} />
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
