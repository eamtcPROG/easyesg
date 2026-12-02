import type { SupportAccessLogEntry } from '@easyesg/contracts';
import { Button, Panel } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'use-intl';
import { EndAccess } from '../../in-progress/list/end-access';
import { GrantCountdown } from '../../shared/grant-countdown';

/**
 * One grant given with a request to support (task 238): the organization, who gave it and under which request's
 * reference, and when it ends with its countdown. **Any operator may open its report and any may end it**, since such a
 * grant is support's rather than one operator's (`architecture.md` §12.5.6's task-238 row (1), (7)).
 */
export function WithRequestItem({
  entry,
  onRead,
}: {
  readonly entry: SupportAccessLogEntry;
  readonly onRead: () => void;
}) {
  const t = useTranslations('platform.supportAccess');
  const format = useFormatter();

  return (
    <Panel className="flex flex-col gap-[var(--space-3)]">
      <h3 className="t-body-strong">{entry.organizationName ?? t('log.deletedOrganization')}</h3>
      <p className="t-body text-[var(--text-muted)] wrap-anywhere">
        {t('withRequest.givenBy', {
          email: entry.requesterEmail ?? t('log.formerMember'),
          reference: entry.ticketReference,
        })}
      </p>
      {entry.expiresAt === null ? null : (
        <p className="t-body flex flex-wrap gap-x-[var(--space-2)]">
          <span>{t('inProgress.active', { time: format.dateTime(entry.expiresAt, 'stamp') })}</span>
          <GrantCountdown expiresAt={entry.expiresAt} />
        </p>
      )}
      <div className="flex flex-wrap items-start gap-[var(--space-3)]">
        <Button type="button" onClick={onRead}>
          {t('withRequest.read')}
        </Button>
        <EndAccess grant={{ organizationId: entry.organizationId, requestId: entry.id }} />
      </div>
    </Panel>
  );
}
