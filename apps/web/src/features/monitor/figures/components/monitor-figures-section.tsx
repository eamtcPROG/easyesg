import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readCombinedFigures } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { figuresApiQuery, readFiguresView } from '../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from './monitor-figures-messages';
import { MonitorFiguresTable } from './monitor-figures-table';
import styles from './monitor-figures.module.css';

/**
 * S-48's one region (task 250.2; FR-224; UC-229, UC-232; `design_spec.md` S-48): the read, the heading and which of
 * §8.1's arms applies. **The view is read before the figures**, since the year, the columns, the source and the search
 * are the read's own query; the words load beside it. Every member reads it, an officer cut to their clients by the
 * api; its one refusal is an organization that is no monitor (403), S-46's.
 */
export async function MonitorFiguresSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const view = readFiguresView(await searchParams);
  const [read, t] = await Promise.all([
    readCombinedFigures(figuresApiQuery(view)),
    getTranslations(MONITOR_FIGURES_MESSAGES),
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
    body = <MonitorFiguresTable figures={read.figures} view={view} />;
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
