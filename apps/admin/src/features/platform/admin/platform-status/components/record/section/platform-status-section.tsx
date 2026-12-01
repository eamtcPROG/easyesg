import { useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { platformStatusQuery } from '../../../queries/platform-status';
import { readPlatformStatusOutcome } from '../../../tools/platform-status-read';
import { PlatformStatusBoard } from '../board/platform-status-board';
import { PlatformStatusForbidden } from '../states/platform-status-forbidden';
import { PlatformStatusLoading } from '../states/platform-status-loading';
import { PlatformStatusUnavailable } from '../states/platform-status-unavailable';

/**
 * A-24's record region (task 233). **The section reads and picks the arm**: the record, §5.2's permission state for an
 * operator whose roles do not publish the status, a sign-in for a session that ended, or a retry.
 */
export function PlatformStatusSection() {
  const query = useQuery(platformStatusQuery());

  if (query.data === undefined) {
    return query.isError ? (
      <PlatformStatusUnavailable onRetry={() => void query.refetch()} />
    ) : (
      <PlatformStatusLoading />
    );
  }

  const read = readPlatformStatusOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <PlatformStatusForbidden />;
    case REALM_READ.UNAVAILABLE:
      return <PlatformStatusUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY:
      return <PlatformStatusBoard record={read.record} />;
  }
}
