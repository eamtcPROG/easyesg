import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { RecordLoading } from '~/shared/record-loading';
import { legalControllerQuery } from '../../../queries/legal-controller';
import { readLegalControllerOutcome } from '../../../tools/legal-controller-read';
import { LegalControllerPage } from '../../page/legal-controller-page';
import { LegalControllerBoard } from '../board/legal-controller-board';
import { LEGAL_CONTROLLER_MESSAGES } from '../shared/legal-controller-messages';
import { LegalControllerForbidden } from '../states/legal-controller-forbidden';
import { LegalControllerUnavailable } from '../states/legal-controller-unavailable';

/** The facts the record holds — the registered name, the IDNO, the address and the contact. */
const FIELDS = 4;

/**
 * A-21's record region (task 75). **The section reads and picks the arm**: the record, §5.2's permission state for a
 * Billing Operator, a sign-in for a session that ended, or a retry — each beneath the screen's title.
 */
export function LegalControllerSection() {
  const t = useTranslations(LEGAL_CONTROLLER_MESSAGES);
  const query = useQuery(legalControllerQuery());

  if (query.data === undefined) {
    return (
      <LegalControllerPage>
        {query.isError ? (
          <LegalControllerUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <RecordLoading label={t('loading')} groups={FIELDS} />
        )}
      </LegalControllerPage>
    );
  }

  const read = readLegalControllerOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <LegalControllerPage>
          <LegalControllerForbidden />
        </LegalControllerPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <LegalControllerPage>
          <LegalControllerUnavailable onRetry={() => void query.refetch()} />
        </LegalControllerPage>
      );
    case REALM_READ.READY:
      return <LegalControllerBoard record={read.record} />;
  }
}
