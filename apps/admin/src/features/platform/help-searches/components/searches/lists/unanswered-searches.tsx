import type { UnansweredSearch } from '@easyesg/contracts';
import { COLUMN_ALIGN, COLUMN_SIZE, DataTable, TABLE_CAPTION } from '@easyesg/ui';
import { memo, useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { wholeDate } from '~/shared/whole-date';
import { ChooseAction } from './choose-action';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/**
 * What readers did not find over the window (task 232; the task-232 row (3), (4)): searches that kept no article, and
 * what readers sent from *Nothing here answered it?*, grouped by their words, most first — the second count saying how
 * many a reader sent. In the api's order, which is the ranking.
 *
 * **Memoized** (task 278.4): the dialogue a row opened redraws no row.
 */
export const UnansweredSearches = memo(function UnansweredSearches({
  rows,
  chosen,
  onChoose,
}: {
  readonly rows: readonly UnansweredSearch[];
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: ((words: string) => void) | null;
}) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.unanswered`);
  const format = useFormatter();

  const columns = useMemo(
    () => [
      { key: 'words', header: t('columns.words'), cell: (row: UnansweredSearch) => row.words },
      { key: 'times', header: t('columns.times'), align: COLUMN_ALIGN.END, cell: (row: UnansweredSearch) => row.times },
      { key: 'reports', header: t('columns.reports'), align: COLUMN_ALIGN.END, cell: (row: UnansweredSearch) => row.reports },
      {
        key: 'last',
        header: t('columns.last'),
        size: COLUMN_SIZE.SNUG,
        cell: (row: UnansweredSearch) => wholeDate(format.dateTime(row.lastSearchedAt, 'stamp')),
      },
      {
        key: 'action',
        header: t('columns.action'),
        size: COLUMN_SIZE.FIT,
        cell: (row: UnansweredSearch) => (
          <ChooseAction words={row.words} shown={chosen.has(row.words)} onChoose={onChoose} />
        ),
      },
    ],
    [t, format, chosen, onChoose],
  );

  return (
    <ScreenCard id="help-searches-unanswered" title={t('title')} description={t('lede')}>
      {rows.length === 0 ? (
        <ScreenCardBody>
          <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>
        </ScreenCardBody>
      ) : (
        <ScreenCardTable>
          <DataTable
            caption={t('caption')}
            captionAs={TABLE_CAPTION.HEARD}
            columns={columns}
            rows={rows}
            rowKey={(row) => row.words}
          />
        </ScreenCardTable>
      )}
    </ScreenCard>
  );
});
