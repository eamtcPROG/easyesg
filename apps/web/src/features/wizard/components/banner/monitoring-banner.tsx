import { Banner, CALLOUT_INTENT } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { readReportWatchers } from '@/server/data/monitor';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';

/**
 * The step's notice that the report is being followed (task 247.2; FR-222; `design_spec.md` S-07, amended for task 247):
 * the organizations whose request this report answers, named, because **they read it as it is filled in, unfinished
 * answers included** — said where the answers are written, so nobody types in the belief that only colleagues see it.
 * Its ordinary state is absent: a report no request names, or a read that failed, draws nothing.
 *
 * Read on its own boundary with no fallback (the support-access banner's reason): a skeleton would reserve and then
 * collapse a band on nearly every step.
 */
export async function MonitoringBanner({ reportId }: { readonly reportId: string }) {
  const [watchers, t, format] = await Promise.all([
    readReportWatchers(reportId),
    getTranslations(`${WIZARD_MESSAGES}.monitoring`),
    getFormatter(),
  ]);
  if (watchers.length === 0) return null;
  return (
    <Banner
      intent={CALLOUT_INTENT.INFO}
      title={t('title', { count: watchers.length })}
      // Who to ask is in the body: the administrator, on the organization's access page.
      action={null}
    >
      {t('body', {
        count: watchers.length,
        names: format.list(
          watchers.map((watcher) => watcher.name),
          'enumeration',
        ),
      })}
    </Banner>
  );
}
