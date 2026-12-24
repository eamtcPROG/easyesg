import type { ApiFailure } from '@easyesg/contracts';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ, realmReadFailureOf } from '~/realm/tools/realm-read';
import { RulesForbidden } from './rules-forbidden';
import { RulesUnavailable } from './rules-unavailable';

/** What A-05 shows where the api refused a reading: a sign-in for an ended session, the permission state, or a retry. */
export function RulesFailure({ failure, onRetry }: { readonly failure: ApiFailure; readonly onRetry: () => void }) {
  switch (realmReadFailureOf(failure).kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <RulesForbidden />;
    default:
      return <RulesUnavailable onRetry={onRetry} />;
  }
}
