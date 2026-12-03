import { USAGE_STANDING, UsageCounter } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { UsageRegion } from '@/lib/usage-region';
import { ACCESS_MESSAGES } from '../shared/access-messages';

/**
 * S-16's seat counter, beside the heading as the artboard draws it (task 142; UX-52).
 *
 * **The words carry the standing, not only the mark** (UX-102): *one left* and *none left* are in the
 * sentence, because `UsageCounter` marks the row and owns no text. No plan is named and no path is
 * linked — nothing to upgrade to until task 63.1. Where the plan sets no ceiling (task 54.2) the counter
 * states the seats held alone.
 *
 * A Server Component: it renders once per read and holds no state, so its catalogue stays out of the
 * bundle.
 */
export async function SeatCounter({ region }: { readonly region: UsageRegion }) {
  const t = await getTranslations(`${ACCESS_MESSAGES}.seats`);

  // No ceiling (task 54.2): the count alone, with nothing to warn about and no limit to state.
  if (!region.bounded) {
    return <UsageCounter standing={region.standing}>{t('counterUnbounded', { used: region.used })}</UsageCounter>;
  }

  let text: string;
  switch (region.standing) {
    case USAGE_STANDING.REACHED:
      text = t('counterReached', { used: region.used, limit: region.limit });
      break;
    case USAGE_STANDING.APPROACHING:
      text = t('counterApproaching', { used: region.used, limit: region.limit });
      break;
    case USAGE_STANDING.WITHIN:
      text = t('counter', { used: region.used, limit: region.limit });
      break;
    default: {
      // Exhaustive by type: a standing added to the vocabulary fails to compile here rather than
      // being drawn silently with the "within" sentence.
      const unhandled: never = region;
      throw new Error(`Unhandled seat standing: ${JSON.stringify(unhandled)}`);
    }
  }

  return <UsageCounter standing={region.standing}>{text}</UsageCounter>;
}
