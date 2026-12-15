import type { FrequentSearch } from '@easyesg/contracts';
import { COLUMN_ALIGN, DataTable } from '@easyesg/ui';
import { memo, useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ChooseAction } from '../shared/choose-action';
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
        cell: (row: FrequentSearch) => format.dateTime(row.lastSearchedAt, 'stamp'),
      },
      {
        key: 'action',
        header: t('columns.action'),
        cell: (row: FrequentSearch) => (
          <ChooseAction words={row.words} shown={chosen.has(row.words)} onChoose={onChoose} />
        ),
      },
    ],
    [t, format, chosen, onChoose],
  );

  return (
    <section aria-labelledby="help-searches-frequent" className="flex flex-col gap-[var(--space-3)]">
      <h2 id="help-searches-frequent" className="t-heading-3">
        {t('title')}
      </h2>
      <p className="t-body text-[var(--text-muted)]">{t('lede')}</p>
      {rows.length === 0 ? (
        <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>
      ) : (
        <DataTable caption={t('caption')} columns={columns} rows={rows} rowKey={(row) => row.words} />
      )}
    </section>
  );
});
