import { marksFrom, type ConsoleSupportRequest, type SupportRequestStatus } from '@easyesg/contracts';
import { COLUMN_SIZE, BUTTON_VARIANT, Button, OverflowMenu, StatusChip, type DataTableColumn } from '@easyesg/ui';
import { useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { wholeDate } from '~/shared/whole-date';
import { SUPPORT_REQUEST_STATUS_MEANING } from '../../../tools/support-request-status';
import { SUPPORT_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

export const SUPPORT_REQUESTS_COLUMN = {
  REFERENCE: 'reference',
  REQUEST: 'request',
  TOPIC: 'topic',
  SENT: 'sent',
  STATUS: 'status',
  ACTION: 'action',
} as const;

export type SupportRequestsColumn = (typeof SUPPORT_REQUESTS_COLUMN)[keyof typeof SUPPORT_REQUESTS_COLUMN];

/**
 * A-22's columns (task 239): the reference a reply quotes, the request — its first line, and who sent it for which
 * organization — its topic, when it was sent, where it stands with when that last changed, and the marks it may take.
 * **Every other status is offered**, since any moves to any (the task-239 row (1)); while one row's mark is in flight,
 * its pressed button is busy and every other mark waits. **Recording a data-subject request is the row's ⋯** (task 196),
 * apart from the marks, which every request takes: few requests are one, and any may be, since no topic says so. So are
 * **exporting the sender's account data** (task 198) and **erasing it** (task 197), the last set apart below them as the
 * one item that cannot be undone.
 */
export function useSupportRequestsColumns({
  marking,
  onMark,
  onRecordData,
  onExportData,
  onEraseData,
}: {
  readonly marking: string | null;
  readonly onMark: (id: string, status: SupportRequestStatus) => void;
  readonly onRecordData: (request: ConsoleSupportRequest) => void;
  readonly onExportData: (request: ConsoleSupportRequest) => void;
  readonly onEraseData: (request: ConsoleSupportRequest) => void;
}): readonly DataTableColumn<ConsoleSupportRequest, SupportRequestsColumn>[] {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  const tRow = useTranslations('chrome.rowActions');
  const format = useFormatter();

  return useMemo(
    () => [
      {
        key: SUPPORT_REQUESTS_COLUMN.REFERENCE,
        header: t('columns.reference'),
        size: COLUMN_SIZE.FIT,
        cell: (request: ConsoleSupportRequest) => <span translate="no">{request.reference}</span>,
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.REQUEST,
        header: t('columns.request'),
        cell: (request: ConsoleSupportRequest) => (
          <span className="flex flex-col gap-[var(--space-1)]">
            <span>{request.title}</span>
            <span className="t-caption text-[var(--text-muted)]">
              {request.organizationName === null
                ? t('sender.visitor', { name: request.senderName })
                : t('sender.member', { name: request.senderName, organization: request.organizationName })}
            </span>
          </span>
        ),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.TOPIC,
        header: t('columns.topic'),
        cell: (request: ConsoleSupportRequest) => t(`topics.${request.topic}`),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.SENT,
        header: t('columns.sent'),
        size: COLUMN_SIZE.SNUG,
        cell: (request: ConsoleSupportRequest) => wholeDate(format.dateTime(request.sentAt, 'stamp')),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.STATUS,
        header: t('columns.status'),
        size: COLUMN_SIZE.SNUG,
        cell: (request: ConsoleSupportRequest) => (
          <span className="flex flex-col items-start gap-[var(--space-1)]">
            <StatusChip meaning={SUPPORT_REQUEST_STATUS_MEANING[request.status]}>{t(`statuses.${request.status}`)}</StatusChip>
            <span className="t-caption text-[var(--text-muted)]">
              {t('changed', { time: wholeDate(format.dateTime(request.changedAt, 'stamp')) })}
            </span>
          </span>
        ),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.ACTION,
        header: t('columns.action'),
        size: COLUMN_SIZE.FIT,
        cell: (request: ConsoleSupportRequest) => (
          // One row where the table has its width, and two below 1280 px, where one would leave the request no room.
          <span className="flex items-center gap-[var(--space-3)] max-xl:w-36 max-xl:flex-wrap [&_button]:min-h-8 [&_button]:shrink-0">
            {marksFrom(request.status).map((status) => (
              <Button
                key={status}
                type="button"
                variant={BUTTON_VARIANT.SECONDARY}
                busy={marking === request.id}
                disabled={marking !== null && marking !== request.id}
                aria-label={t(`marks.${status}.label`, { reference: request.reference })}
                onClick={() => onMark(request.id, status)}
              >
                {t(`marks.${status}.action`)}
              </Button>
            ))}
            <OverflowMenu
              label={tRow('more', { name: request.reference })}
              items={[
                { key: 'record', label: t('recordData'), onSelect: () => onRecordData(request) },
                { key: 'export', label: t('exportData'), onSelect: () => onExportData(request) },
                {
                  key: 'erase',
                  label: t('eraseData'),
                  onSelect: () => onEraseData(request),
                  destructive: true,
                },
              ]}
            />
          </span>
        ),
      },
    ],
    [t, tRow, format, marking, onMark, onRecordData, onExportData, onEraseData],
  );
}
