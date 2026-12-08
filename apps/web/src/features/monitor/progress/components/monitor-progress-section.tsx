import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readProgressBoard } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readProgressView } from '../tools/progress-board';
import { MONITOR_PROGRESS_MESSAGES } from './monitor-progress-messages';
import { MonitorProgressList } from './monitor-progress-list';
import styles from './monitor-progress.module.css';

/**
 * S-47's one region (task 250.1; FR-223; UC-228, UC-232; `design_spec.md` S-47): the read, the heading and which of
 * §8.1's arms applies. **Every member reads it** — the Administrator every client, an officer their assigned clients, the
 * api cutting the rows and the counts alike (`architecture.md` §12.5.6's task-250 row (2)) — so no role is read here,
 * the reminder included (task 251.2; OQ-17): an officer reminds the clients the board already cuts to.
 * **Its one refusal is an organization that is no monitor** (403), S-46's.
 */
export async function MonitorProgressSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, t] = await Promise.all([searchParams, readProgressBoard(), getTranslations(MONITOR_PROGRESS_MESSAGES)]);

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
    body = <MonitorProgressList board={read.board} view={readProgressView(query)} />;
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
