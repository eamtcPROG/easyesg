import { ViewTabs } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { FIGURES_TAB, figuresViewQuery, type FiguresView } from '../../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';

/**
 * *By client* and *Totals* (task 293; `design_spec.md` S-48) — two views of the one read, each its own address (UX-4), so
 * the choice survives a reload and Back moves it. Choosing either keeps the year, the source, the columns, the search and
 * the order, and starts the client list again at its first page.
 */
export function MonitorFiguresTabs({ view }: { readonly view: FiguresView }) {
  const t = useTranslations(`${MONITOR_FIGURES_MESSAGES}.views`);
  return (
    <ViewTabs
      linkComponent={Link}
      label={t('label')}
      current={view.tab}
      tabs={Object.values(FIGURES_TAB).map((tab) => ({
        key: tab,
        href: withQuery(ROUTES.MONITOR_FIGURES, figuresViewQuery({ ...view, tab, page: 1 })),
        name: t(tab),
      }))}
    />
  );
}
