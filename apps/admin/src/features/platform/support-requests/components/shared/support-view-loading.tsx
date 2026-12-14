import { SKELETON_SHAPE, Skeleton } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SupportViewMessages } from './support-requests-messages';

const PLACEHOLDER_ROWS = 6;

/** A view's *loading — initial* (tasks 239, 196), announced once, in its own words. */
export function SupportViewLoading({ messages }: { readonly messages: SupportViewMessages }) {
  const t = useTranslations(messages);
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
