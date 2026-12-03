import { SKELETON_SHAPE, Skeleton } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/** One placeholder per group the record holds — the state, the message, the maintenance. */
const PLACEHOLDER_GROUPS = 3;

/** A-24's *loading — initial* (task 233), announced once. */
export function PlatformStatusLoading() {
  const t = useTranslations(PLATFORM_STATUS_MESSAGES);

  return (
    <div className="flex flex-col gap-[var(--space-5)]" aria-busy="true">
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <Skeleton shape={SKELETON_SHAPE.HEADING} className="w-[18rem]" />
      <div className="flex flex-col gap-[var(--space-2)]">
        {Array.from({ length: PLACEHOLDER_GROUPS }, (_, index) => (
          <Skeleton key={index} shape={SKELETON_SHAPE.BLOCK} className="w-full" />
        ))}
      </div>
    </div>
  );
}
