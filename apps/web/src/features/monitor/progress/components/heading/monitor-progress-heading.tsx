import { getTranslations } from 'next-intl/server';
import { ROUTES } from '@/lib/routes';
import { PortfolioHeading } from '../../../shared/portfolio-heading';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';

/**
 * S-47's heading (tasks 250.1, 293), above whichever arm the section draws and in the loading state alike, so nothing moves when
 * the board arrives. At its end the way to S-48.
 */
export async function MonitorProgressHeading() {
  const t = await getTranslations(MONITOR_PROGRESS_MESSAGES);
  return (
    <PortfolioHeading title={t('title')} lede={t('lede')} sibling={{ href: ROUTES.MONITOR_FIGURES, words: t('toFigures') }} />
  );
}
