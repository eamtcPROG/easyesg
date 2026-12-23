import type { ContentFallback } from '@easyesg/contracts';
import { isLocale } from '@easyesg/i18n';
import { COLUMN_ALIGN, DataTable, TABLE_CAPTION, type DataTableColumn } from '@easyesg/ui';
import { memo, useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { wholeDate } from '~/shared/whole-date';

const QUEUE_COLUMN = { ITEM: 'item', LOCALE: 'locale', COUNT: 'count', LAST: 'last' } as const;
type QueueColumn = (typeof QUEUE_COLUMN)[keyof typeof QUEUE_COLUMN];

const rowKey = (entry: ContentFallback): string => `${entry.contentKey}/${entry.locale}`;

/**
 * FR-64's queue on A-03 (task 67.5; UC-74; 182/38): each item read in a locale it lacks, how often and when last — the
 * reader was served Romanian. Most-read first, the order the api answers, so a translator starts where it matters most.
 * A row leaves on its own once a published translation exists.
 *
 * **Memoized** (task 278.4): what the page above it redraws for redraws no row of it.
 */
export const FallbackQueue = memo(function FallbackQueue({ entries }: { readonly entries: readonly ContentFallback[] }) {
  const t = useTranslations('platform.content.queue');
  const tLocales = useTranslations('platform.names.locales');
  const format = useFormatter();

  const columns = useMemo<readonly DataTableColumn<ContentFallback, QueueColumn>[]>(
    () => [
      { key: QUEUE_COLUMN.ITEM, header: t('item'), cell: (entry) => <span translate="no">{entry.contentKey}</span> },
      {
        key: QUEUE_COLUMN.LOCALE,
        header: t('locale'),
        cell: (entry) => (isLocale(entry.locale) ? tLocales(entry.locale) : entry.locale),
      },
      { key: QUEUE_COLUMN.COUNT, header: t('count'), align: COLUMN_ALIGN.END, cell: (entry) => format.number(entry.occurrences) },
      { key: QUEUE_COLUMN.LAST, header: t('last'), cell: (entry) => wholeDate(format.dateTime(entry.lastSeenAt, 'stamp')) },
    ],
    [t, tLocales, format],
  );

  return (
    <ScreenCard id="content-queue" title={t('title')} description={t('lede')}>
      {entries.length === 0 ? (
        <ScreenCardBody>
          <p className="t-body">{t('empty')}</p>
        </ScreenCardBody>
      ) : (
        <ScreenCardTable>
          <DataTable
            caption={t('caption')}
            captionAs={TABLE_CAPTION.HEARD}
            columns={columns}
            rows={entries}
            rowKey={rowKey}
          />
        </ScreenCardTable>
      )}
    </ScreenCard>
  );
});
