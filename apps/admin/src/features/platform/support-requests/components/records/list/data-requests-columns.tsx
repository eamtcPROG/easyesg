import type { DataSubjectRequestRecord } from '@easyesg/contracts';
import { COLUMN_SIZE, BUTTON_VARIANT, Button, STATUS_MEANING, StatusChip, type DataTableColumn } from '@easyesg/ui';
import { useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { dayWithMonth, wholeDate } from '~/shared/whole-date';
import { instantOfLegalDay } from '../../../tools/legal-day';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { RecordedData } from './recorded-data';

export const DATA_REQUESTS_COLUMN = {
  REFERENCE: 'reference',
  KIND: 'kind',
  RECEIVED: 'received',
  FULFILLED: 'fulfilled',
  DATA: 'data',
  RECORDED: 'recorded',
  ACTION: 'action',
} as const;

export type DataRequestsColumn = (typeof DATA_REQUESTS_COLUMN)[keyof typeof DATA_REQUESTS_COLUMN];

/**
 * The records' columns (task 196): the reference the request is found by in support's mailbox, with whether a later
 * record replaced this one and which one it replaced itself; what was asked; the day it arrived and the day it was
 * carried out, *late* beside it with the day it was due; the data it was carried out on; and when it was recorded.
 * **Only a record that stands can be corrected**, so a replaced one offers nothing.
 */
export function useDataRequestsColumns({
  onCorrect,
}: {
  readonly onCorrect: (record: DataSubjectRequestRecord) => void;
}): readonly DataTableColumn<DataSubjectRequestRecord, DataRequestsColumn>[] {
  const t = useTranslations(DATA_REQUESTS_MESSAGES);
  const format = useFormatter();

  return useMemo(
    () => [
      {
        key: DATA_REQUESTS_COLUMN.REFERENCE,
        header: t('columns.reference'),
        cell: (record: DataSubjectRequestRecord) => (
          <span className="flex flex-col items-start gap-[var(--space-1)]">
            <span className="whitespace-nowrap" translate="no">
              {record.reference}
            </span>
            {record.replacedAt === null ? null : (
              <StatusChip meaning={STATUS_MEANING.INACTIVE}>{t('replaced')}</StatusChip>
            )}
            {record.corrects === null ? null : (
              <span className="t-caption text-[var(--text-muted)]">
                {t('corrects', {
                  reference: record.corrects.reference,
                  time: format.dateTime(record.corrects.recordedAt, 'stamp'),
                })}
              </span>
            )}
          </span>
        ),
      },
      {
        key: DATA_REQUESTS_COLUMN.KIND,
        header: t('columns.kind'),
        cell: (record: DataSubjectRequestRecord) => t(`kinds.${record.kind}`),
      },
      {
        key: DATA_REQUESTS_COLUMN.RECEIVED,
        header: t('columns.received'),
        size: COLUMN_SIZE.SNUG,
        cell: (record: DataSubjectRequestRecord) =>
          dayWithMonth(format.dateTime(instantOfLegalDay(record.receivedOn), 'short')),
      },
      {
        key: DATA_REQUESTS_COLUMN.FULFILLED,
        header: t('columns.fulfilled'),
        size: COLUMN_SIZE.SNUG,
        cell: (record: DataSubjectRequestRecord) => (
          <span className="flex flex-col items-start gap-[var(--space-1)]">
            <span>{dayWithMonth(format.dateTime(instantOfLegalDay(record.fulfilledOn), 'short'))}</span>
            {record.late ? (
              <>
                <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('late')}</StatusChip>
                <span className="t-caption text-[var(--text-muted)]">
                  {t('due', { day: wholeDate(format.dateTime(instantOfLegalDay(record.dueOn), 'short')) })}
                </span>
              </>
            ) : null}
          </span>
        ),
      },
      {
        key: DATA_REQUESTS_COLUMN.DATA,
        header: t('columns.data'),
        cell: (record: DataSubjectRequestRecord) => <RecordedData record={record} />,
      },
      {
        key: DATA_REQUESTS_COLUMN.RECORDED,
        header: t('columns.recorded'),
        size: COLUMN_SIZE.SNUG,
        cell: (record: DataSubjectRequestRecord) => wholeDate(format.dateTime(record.recordedAt, 'stamp')),
      },
      {
        key: DATA_REQUESTS_COLUMN.ACTION,
        header: t('columns.action'),
        size: COLUMN_SIZE.FIT,
        cell: (record: DataSubjectRequestRecord) =>
          record.replacedAt === null ? (
            <Button
              type="button"
              variant={BUTTON_VARIANT.SECONDARY}
              aria-label={t('correct.label', {
                reference: record.reference,
                time: format.dateTime(record.recordedAt, 'stamp'),
              })}
              onClick={() => onCorrect(record)}
            >
              {t('correct.action')}
            </Button>
          ) : null,
      },
    ],
    [t, format, onCorrect],
  );
}
