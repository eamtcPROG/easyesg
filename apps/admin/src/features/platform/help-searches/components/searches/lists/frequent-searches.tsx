import type { FrequentSearch } from '@easyesg/contracts';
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
 * The searches made most often over the window (task 232; the task-232 row (4)), most first, each with what its latest
 * search kept — a frequent search that keeps nothing is the library's gap as surely as an unanswered one. In the api's
 * order, which is the ranking.
 *
 * **Memoized** (task 278.4): the dialogue a row opened redraws no row.
 */
export const FrequentSearches = memo(function FrequentSearches({
  rows,
  chosen,
  onChoose,
}: {
  readonly rows: readonly FrequentSearch[];
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: ((words: string) => void) | null;
}) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.frequent`);
  const format = useFormatter();

  const columns = useMemo(
    () => [
      { key: 'words', header: t('columns.words'), cell: (row: FrequentSearch) => row.words },
      { key: 'searches', header: t('columns.searches'), align: COLUMN_ALIGN.END, cell: (row: FrequentSearch) => row.searches },
      {
        key: 'kept',
        header: t('columns.kept'),
        align: COLUMN_ALIGN.END,
        cell: (row: FrequentSearch) => row.latestMatched,
      },
      {
        key: 'last',
        header: t('columns.last'),
        size: COLUMN_SIZE.SNUG,
        cell: (row: FrequentSearch) => wholeDate(format.dateTime(row.lastSearchedAt, 'stamp')),
      },
      {
        key: 'action',
        header: t('columns.action'),
        size: COLUMN_SIZE.FIT,
        cell: (row: FrequentSearch) => (
          <ChooseAction words={row.words} shown={chosen.has(row.words)} onChoose={onChoose} />
        ),
      },
    ],
    [t, format, chosen, onChoose],
  );

  return (
    <ScreenCard id="help-searches-frequent" title={t('title')} description={t('lede')}>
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
