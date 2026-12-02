import { SKELETON_SHAPE, Skeleton } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

const PLACEHOLDER_ROWS = 6;

/** A-22's *loading — initial* (task 239), announced once. */
export function SupportRequestsLoading() {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  return (
    <div className="flex flex-col gap-[var(--space-4)]" aria-busy="true">
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <Skeleton shape={SKELETON_SHAPE.HEADING} className="w-[16rem]" />
      <div className="flex flex-col gap-[var(--space-2)]">
        {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
          <Skeleton key={index} shape={SKELETON_SHAPE.BLOCK} className="w-full" />
        ))}
      </div>
    </div>
  );
}
