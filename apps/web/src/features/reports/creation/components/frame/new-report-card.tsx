import { RecordCard } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ROUTES } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';

/**
 * S-39's frame: the back bar, the title and the one white card every state of the screen stands in (task 288) — the
 * questions, the read in flight and the read that failed alike, so nothing moves when the content arrives.
 *
 * **The way back leads up to S-06, not to wherever the reader came from** (project owner, 30 Sep 2026): S-06 is where
 * *cancel* leads and where the breadcrumb's one step leads, so all three ways out agree. A reader who came from S-05
 * still has the browser's Back.
 *
 * **No leave question**: the company and the year live in the address, and dates typed for a year nobody has opened are a
 * few seconds' work (task 312). **Directive-free and not async**, so the states draw it on the server and the form in the
 * browser.
 */
export function NewReportCard({
  actions,
  aside,
  children,
}: {
  readonly actions?: ReactNode;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  const t = useTranslations(REPORT_CREATION_MESSAGES);
  const tReports = useTranslations(REPORTS_MESSAGES);

  return (
    <RecordCard
      bar={
        <PageBackBar
          back={{ href: ROUTES.REPORTS, label: t('back') }}
          trail={[{ href: ROUTES.REPORTS, label: tReports('title') }]}
          current={t('title')}
        />
      }
      title={t('title')}
      summary={t('lede')}
      actions={actions}
      aside={aside}
    >
      {children}
    </RecordCard>
  );
}
