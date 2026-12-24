import { getTranslations } from 'next-intl/server';
import { ROUTES } from '@/lib/routes';
import { PortfolioHeading } from '../../../shared/portfolio-heading';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';

/**
 * S-48's heading (tasks 250.2, 293), above whichever arm the section draws and in the loading state alike, so nothing moves when
 * the figures arrive. At its end the way to S-47.
 */
export async function MonitorFiguresHeading() {
  const t = await getTranslations(MONITOR_FIGURES_MESSAGES);
  return (
    <PortfolioHeading title={t('title')} lede={t('lede')} sibling={{ href: ROUTES.MONITOR_PROGRESS, words: t('toProgress') }} />
  );
}
