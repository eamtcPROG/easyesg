import type { PlatformStatusRecord } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's change attribution (task 233) — §4.6's Record element: who last published the status, and when; or that the
 * status in force is the platform's starting one, which no operator published; or that none readable is, in which case
 * S-32 reports no status (§12.5.6's task-233 row (5)).
 */
export function PlatformStatusAttribution({ record }: { readonly record: PlatformStatusRecord }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.attribution`);
  const format = useFormatter();

  return (
    <dl className="t-body grid grid-cols-1 gap-y-[var(--space-1)] sm:grid-cols-[auto_1fr] sm:gap-x-[var(--space-4)]">
      <dt className="text-[var(--text-muted)]">{t('label')}</dt>
      <dd>
        {record.revision === 0 || record.changedAt === null || record.state === null
          ? t('never')
          : record.changedByEmail === null
            ? t('seeded')
            : t('by', { email: record.changedByEmail, time: format.dateTime(record.changedAt, 'stamp') })}
      </dd>
    </dl>
  );
}
