import { RELATIONSHIP_STATE } from '@easyesg/contracts';
import { notFound } from 'next/navigation';
import { readClientAccess, readGrantableEntities } from '@/server/data/advisor-access';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { NOTICE_REGION } from '../../../tools/access-state';
import { ACCESS_TAB, mayBeClient } from '../../../tools/access-tabs';
import { entryFor } from '../../../tools/advisor-access';
import { AccessPolling } from '../../poll/access-polling';
import { AccessProvider } from '../../shared/access-context';
import { AccessNotice } from '../../shared/access-notice';
import { AccessRecordFrame } from '../../shared/access-record-frame';
import { AccessNotPermitted } from '../../states/access-not-permitted';
import { RecordNotRunning } from '../../states/record-not-running';
import { AdvisorActs } from '../dialogs/advisor-acts';
import { AdvisorRecord } from '../record/advisor-record';
import { AdvisorAccessUnavailable } from '../states/advisor-access-unavailable';

/**
 * One firm's page (task 289; FR-195, FR-197, FR-198): a running grant, read out of the same list its tab shows, since
 * the api answers the whole of it and a second read would be a second truth.
 *
 * **The provider stands above every arm**, so revoking the access here — which leaves nothing running — keeps the
 * sentence saying what was done over the state that says there is nothing left.
 */
export async function AdvisorRecordSection({ relationshipId }: { readonly relationshipId: string }) {
  if (!mayBeClient(await readActiveMembership())) notFound();
  const [read, entities] = await Promise.all([readClientAccess(), readGrantableEntities()]);

  if (read.status !== TENANT_READ.READY) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    if (read.status === TENANT_READ.FORBIDDEN) await redirectToChoiceIfOwed();
    return (
      <AccessRecordFrame>
        <AccessPolling readFailed={read.status === TENANT_READ.UNREACHABLE} />
        {read.status === TENANT_READ.FORBIDDEN ? <AccessNotPermitted /> : <AdvisorAccessUnavailable />}
      </AccessRecordFrame>
    );
  }

  const entry = entryFor({ entries: read.entries, relationshipId, state: RELATIONSHIP_STATE.ACTIVE });
  const answer = <AccessNotice region={NOTICE_REGION.ADVISOR} />;

  return (
    <AccessProvider>
      <AccessRecordFrame>
        <AccessPolling readFailed={false} />
        {entry === null ? (
          <RecordNotRunning tab={ACCESS_TAB.ADVISORS} answer={answer} />
        ) : (
          <>
            <AdvisorRecord entry={entry} answer={answer} />
            <AdvisorActs entry={entry} entities={entities} />
          </>
        )}
      </AccessRecordFrame>
    </AccessProvider>
  );
}
