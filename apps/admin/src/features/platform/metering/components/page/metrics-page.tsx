import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/**
 * A-06's title over whatever state its read is in (task 294). The period and the export wait for the figures: neither
 * says anything before them.
 */
export function MetricsPage({
  period,
  action,
  children,
}: {
  readonly period?: { readonly from: string; readonly to: string };
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  const t = useTranslations(METRICS_MESSAGES);
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      fact={period === undefined ? undefined : t('period', period)}
      action={action}
    >
      {children}
    </ScreenPage>
  );
}
