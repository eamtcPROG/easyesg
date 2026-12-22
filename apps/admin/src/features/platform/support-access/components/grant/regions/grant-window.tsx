import { useFormatter, useTranslations } from 'use-intl';
import { GrantCountdown } from '../../shared/grant-countdown';

/**
 * Above the organization's reports (task 67.9; UX-124): when the grant ends with its countdown, and the sentence that
 * makes it evident the reading is observed — the organization sees it and can end it.
 */
export function GrantWindow({ expiresAt }: { readonly expiresAt: number }) {
  const t = useTranslations('platform.supportAccess');
  const format = useFormatter();

  return (
    <div className="flex flex-col gap-[var(--space-2)]">
      <p className="t-body flex flex-wrap gap-x-[var(--space-2)]">
        <span>{t('inProgress.active', { time: format.dateTime(expiresAt, 'stamp') })}</span>
        <GrantCountdown expiresAt={expiresAt} />
      </p>
      <p className="t-body text-[var(--text-muted)]">{t('grant.observed')}</p>
    </div>
  );
}
