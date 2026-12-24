import { useTranslations } from 'use-intl';
import { REACH_STANDING, type ReachStanding } from '../../../tools/editing/rules-reach';
import { SET_MESSAGES } from './set-messages';

/**
 * How many a change reaches, on a line of its own among what it does (task 296; UX-123) — *none* in words, since a zero
 * reads as a number that failed to load.
 *
 * **The line is there from the start**, so a screen reader is told when the number replaces the wait; where it is not
 * known the callout says so instead, and this is empty.
 *
 * In `shared/` beside the confirmation that draws it.
 */
export function ReachWords({ reach }: { readonly reach: ReachStanding }) {
  const t = useTranslations(SET_MESSAGES);
  return (
    <strong role="status" className="mt-[var(--space-2)] block font-semibold text-[var(--text-default)] empty:mt-0">
      {reach.kind === REACH_STANDING.COUNTING ? t('ask.reach.counting') : null}
      {reach.kind === REACH_STANDING.COUNTED
        ? t('ask.reach.counted', { organizations: reach.reach.organizations, reports: reach.reach.reports })
        : null}
    </strong>
  );
}
