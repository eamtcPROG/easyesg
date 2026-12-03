import { marksFrom, type ConsoleSupportRequest, type SupportRequestStatus } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, StatusChip, type DataTableColumn } from '@easyesg/ui';
import { useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { SUPPORT_REQUEST_STATUS_TONE } from '../../../tools/support-request-status';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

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
 * its pressed button is busy and every other mark waits.
 */
export function useSupportRequestsColumns({
  marking,
  onMark,
}: {
  readonly marking: string | null;
  readonly onMark: (id: string, status: SupportRequestStatus) => void;
}): readonly DataTableColumn<ConsoleSupportRequest, SupportRequestsColumn>[] {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  const format = useFormatter();

  return useMemo(
    () => [
      {
        key: SUPPORT_REQUESTS_COLUMN.REFERENCE,
        header: t('columns.reference'),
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
        cell: (request: ConsoleSupportRequest) => format.dateTime(request.sentAt, 'stamp'),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.STATUS,
        header: t('columns.status'),
        cell: (request: ConsoleSupportRequest) => (
          <span className="flex flex-col items-start gap-[var(--space-1)]">
            <StatusChip tone={SUPPORT_REQUEST_STATUS_TONE[request.status]}>{t(`statuses.${request.status}`)}</StatusChip>
            <span className="t-caption text-[var(--text-muted)]">
              {t('changed', { time: format.dateTime(request.changedAt, 'stamp') })}
            </span>
          </span>
        ),
      },
      {
        key: SUPPORT_REQUESTS_COLUMN.ACTION,
        header: t('columns.action'),
        cell: (request: ConsoleSupportRequest) => (
          <span className="flex flex-wrap gap-[var(--space-2)]">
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
          </span>
        ),
      },
    ],
    [t, format, marking, onMark],
  );
}
