import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { RecordLoading } from '~/shared/record-loading';
import { platformStatusQuery } from '../../../queries/platform-status';
import { readPlatformStatusOutcome } from '../../../tools/platform-status-read';
import { PlatformStatusPage } from '../../page/platform-status-page';
import { PlatformStatusBoard } from '../board/platform-status-board';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';
import { PlatformStatusForbidden } from '../states/platform-status-forbidden';
import { PlatformStatusUnavailable } from '../states/platform-status-unavailable';

/** The groups the form holds — the state, the message and the maintenance. */
const GROUPS = 3;

/**
 * A-24's record region (task 233). **The section reads and picks the arm**: the record, §5.2's permission state for an
 * operator whose roles do not publish the status, a sign-in for a session that ended, or a retry — each beneath the
 * screen's title.
 */
export function PlatformStatusSection() {
  const t = useTranslations(PLATFORM_STATUS_MESSAGES);
  const query = useQuery(platformStatusQuery());

  if (query.data === undefined) {
    return (
      <PlatformStatusPage>
        {query.isError ? (
          <PlatformStatusUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <RecordLoading label={t('loading')} groups={GROUPS} />
        )}
      </PlatformStatusPage>
    );
  }

  const read = readPlatformStatusOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <PlatformStatusPage>
          <PlatformStatusForbidden />
        </PlatformStatusPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <PlatformStatusPage>
          <PlatformStatusUnavailable onRetry={() => void query.refetch()} />
        </PlatformStatusPage>
      );
    case REALM_READ.READY:
      return <PlatformStatusBoard record={read.record} />;
  }
}
