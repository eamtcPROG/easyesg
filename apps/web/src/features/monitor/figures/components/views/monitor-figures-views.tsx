'use client';

import type { CombinedFigures } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { unitWords } from '@/lib/unit-words';
import { ListSearch } from '@/shared/list-search';
import { useWorkbookExport } from '@/shared/use-workbook-export';
import { MonitorExportButton } from '../../../shared/monitor-export-button';
import { MonitorExportNotice } from '../../../shared/monitor-export-notice';
import { saveMonitorWorkbook } from '../../../shared/save-monitor-workbook';
import {
  FIGURES_EXPORT_NAME,
  FIGURES_TAB,
  FROM_FILTER_ANY,
  figuresExportPath,
  figuresViewQuery,
  type FiguresView,
} from '../../tools/combined-figures';
import { MonitorFiguresColumns } from '../columns/monitor-figures-columns';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import { MonitorFiguresTable } from '../table/monitor-figures-table';
import { MonitorFiguresTotals } from '../totals/monitor-figures-totals';
import { MonitorFiguresTabs } from './monitor-figures-tabs';
import { MonitorFiguresToolbar } from './monitor-figures-toolbar';

/**
 * S-48's two views of the one read (tasks 250.2, 293; FR-224; UC-229, UC-232; `design_spec.md` S-48): the tabs, and
 * beneath them one toolbar over whichever is open — the clients' figures, or the totals across them.
 *
 * **What both share is held here**: the view in the address (UX-4) and how it changes, the column chooser, the export
 * with what came of it, and how a unit is worded. Each view lays out the read it is handed.
 */
export function MonitorFiguresViews({ figures, view }: { readonly figures: CombinedFigures; readonly view: FiguresView }) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const tUnit = useTranslations('organization.wizard.field.units');
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [choosing, setChoosing] = useState(false);

  const unitWord = useMemo(() => {
    const words = unitWords(tUnit);
    // A code the platform words — a quantity's — reads as its symbol; a currency's code reads as itself.
    return (unit: string | null): string => (unit === null ? '' : (words[unit] ?? unit));
  }, [tUnit]);

  const setView = useCallback(
    (next: Partial<FiguresView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = figuresViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.MONITOR_FIGURES, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ from: FROM_FILTER_ANY, q: '' }), [setView]);
  const closeColumns = useCallback(() => setChoosing(false), []);
  const applyColumns = useCallback(
    (columns: readonly string[]) => {
      setChoosing(false);
      setView({ columns });
    },
    [setView],
  );

  const save = useMemo(
    () => saveMonitorWorkbook({ path: figuresExportPath(view), fallbackName: FIGURES_EXPORT_NAME }),
    [view],
  );
  const workbook = useWorkbookExport(save);

  const toolbar = (
    <MonitorFiguresToolbar
      search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
      view={view}
      years={figures.years}
      year={figures.year}
      exportButton={<MonitorExportButton workbook={workbook} />}
      onViewChangeAction={setView}
      onColumnsAction={() => setChoosing(true)}
    />
  );

  return (
    <>
      <MonitorFiguresTabs view={view} />
      <MonitorExportNotice workbook={workbook} />
      {view.tab === FIGURES_TAB.TOTALS ? (
        <MonitorFiguresTotals figures={figures} toolbar={toolbar} unitWord={unitWord} onClearAction={clearFilters} />
      ) : (
        <MonitorFiguresTable
          figures={figures}
          view={view}
          toolbar={toolbar}
          unitWord={unitWord}
          onViewChangeAction={setView}
          onClearAction={clearFilters}
        />
      )}
      {choosing ? (
        <MonitorFiguresColumns
          open
          shown={figures.columns}
          offered={figures.offered}
          onCloseAction={closeColumns}
          onApplyAction={applyColumns}
        />
      ) : null}
    </>
  );
}
