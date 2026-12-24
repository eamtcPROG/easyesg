import { ListCard, ListCardMessage, RecordAside } from '@easyesg/ui';
import { notFound } from 'next/navigation';
import { readClientAccess, readGrantableEntities } from '@/server/data/advisor-access';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { BesideAside } from '@/shared/beside-aside';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { NOTICE_REGION } from '../../../tools/access-state';
import { mayBeClient } from '../../../tools/access-tabs';
import { AccessPolling } from '../../poll/access-polling';
import { AccessProvider } from '../../shared/access-context';
import { AccessNotice } from '../../shared/access-notice';
import { AccessNotPermitted } from '../../states/access-not-permitted';
import { AccessCodeSection } from '../aside/access-code-section';
import { HowAdvisorAccessWorks } from '../aside/how-advisor-access-works';
import { AdvisorDialogs } from '../dialogs/advisor-dialogs';
import { AdvisorTable } from '../list/advisor-table';
import { AdvisorAccessUnavailable } from '../states/advisor-access-unavailable';
import { NoAdvisorAccess } from '../states/no-advisor-access';

/**
 * S-16's *Advisors* (tasks 119, 289; FR-192, FR-195 … FR-198; `design_spec.md` S-16's client half) — every advisory firm
 * that asked the organization for access or holds it, each with the one thing to do about it, and beside them how it
 * works and the access code a firm may present instead of an address.
 *
 * **The organization's entities are read beside the entries**, once, for the review's picker; their failure leaves the
 * view whole and is said in that dialogue only. **The provider is drawn whatever the read came to**, so an answer
 * reported above the list outlives a read that fails after it.
 *
 * **A firm's and a monitoring organization's own address here is *not found***: neither is anybody's client, and their
 * tabs do not offer it. Anyone but an administrator is told whose page this is.
 */
export async function AdvisorsSection() {
  if (!mayBeClient(await readActiveMembership())) notFound();
  const [read, entities] = await Promise.all([readClientAccess(), readGrantableEntities()]);

  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    return (
      <>
        <AccessPolling readFailed={false} />
        <AccessNotPermitted />
      </>
    );
  }

  const entries = read.status === TENANT_READ.READY ? read.entries : null;
  const firstUse = entries !== null && entries.length === 0;

  return (
    <AccessProvider>
      <AccessPolling readFailed={entries === null} />
      <AccessNotice region={NOTICE_REGION.ADVISOR} />
      <BesideAside
        aside={
          <RecordAside>
            <HowAdvisorAccessWorks />
            {/* The first-use state carries the code as its one action, so the card does not say it twice. */}
            {firstUse ? null : <AccessCodeSection />}
          </RecordAside>
        }
      >
        <ListCard>
          {entries === null || firstUse ? (
            <ListCardMessage>{firstUse ? <NoAdvisorAccess /> : <AdvisorAccessUnavailable />}</ListCardMessage>
          ) : (
            <AdvisorTable entries={entries} />
          )}
        </ListCard>
      </BesideAside>
      <AdvisorDialogs entries={entries ?? []} entities={entities} />
    </AccessProvider>
  );
}
