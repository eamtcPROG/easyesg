import type { ProblemDocument } from '@easyesg/contracts';
import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { BOARD_MESSAGES } from '../shared/board-messages';

/**
 * S-42 behind the entitlement gate (§8.1's *error — entitlement*; FR-202), in the api's own words until the billing
 * screens give it UX-50's block — unreachable today, the shipped port never denying (task 54.2). Where the refusal
 * carries no words, the permission arm's stand in.
 */
export async function BoardNotEntitled({ problem }: { readonly problem: ProblemDocument }) {
  const t = await getTranslations(`${BOARD_MESSAGES}.error.permission`);
  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={problem.title ?? t('title')}
      // The api's detail says what the plan lacks and what to do about it.
      action={null}
    >
      {problem.detail ?? t('body')}
    </Callout>
  );
}
