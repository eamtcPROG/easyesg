import { SKELETON_SHAPE, Skeleton } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/** One placeholder per region the board draws — the chips, the frequent and the unanswered. */
const PLACEHOLDER_REGIONS = 3;

/** A-23's *loading — initial* (task 232), announced once. */
export function HelpSearchesLoading() {
  const t = useTranslations(HELP_SEARCHES_MESSAGES);
  return (
    <div className="flex flex-col gap-[var(--space-5)]" aria-busy="true">
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <Skeleton shape={SKELETON_SHAPE.HEADING} className="w-[18rem]" />
      {Array.from({ length: PLACEHOLDER_REGIONS }, (_, index) => (
        <Skeleton key={index} shape={SKELETON_SHAPE.BLOCK} className="w-full" />
      ))}
    </div>
  );
}
