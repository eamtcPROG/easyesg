import { getLocale } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { redirect } from '@/i18n/navigation';
import { isFirm, isMonitor } from '@/lib/membership';
import { usageRegion } from '@/lib/usage-region';
import { readAccessRequests } from '@/server/data/access-requests';
import { readFirmStaff } from '@/server/data/firm-staff';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitorStaff } from '@/server/data/monitor';
import { ACCESS_READ, readOrganizationAccess } from '@/server/data/organization-access';
import { readSession } from '@/server/session/session';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readAccessView } from '../../tools/access';
import { FIRM_ARM, firmRegion, monitorRegion, type FirmRegion } from '../../tools/firm-staff';
import { movedPanelHref } from '../../tools/moved-panel';
import { waitingRequests } from '../../tools/waiting-requests';
import { AccessBoard } from '../board/section/access-board';
import { WaitingNotice } from '../board/regions/waiting-notice';
import { ClientsMember } from '../clients/section/clients-member';
import { InviteMember } from '../invite/section/invite-member';
import { AccessPolling } from '../poll/access-polling';
import { RemindLoading } from '../remind/section/remind-loading';
import { RemindSection } from '../remind/section/remind-section';
import { RoleMember } from '../role/section/role-member';
import { AccessProvider } from '../shared/access-context';
import { PeopleProvider } from '../shared/people-context';
import { AccessNotPermitted } from '../states/access-not-permitted';
import { AccessUnreachable } from '../states/access-unreachable';

/**
 * S-16's *People* (task 289; the whole screen until then): the view parsed off the address, the read it decides, and
 * which of §8.1's arms applies (UC-59 … UC-64; cut out of the route by task 134's parent-close review).
 *
 * **An address from before the views were apart leads on first**, before anything is read: a notice sent then opens a
 * dialogue that is over another view now (`moved-panel.ts`).
 *
 * **Sequential after that, and the dependency is real** (task 131): the filter, the order and the page are the
 * API's, so the request cannot be made until the view is parsed — `async-parallel` is about
 * *independent* work. **No clock here**: the standing is derived by the database in the same
 * statement that filters and orders on it. **The seat region is computed here, once** (task 142): the count beneath the
 * table and the invitation's arm read the same value, so they cannot disagree about whether the organization
 * is full. **The reminder is a region of its own** (task 50.3, `remind-section.tsx`): it
 * reads under its own boundary inside the provider, so the list does not wait on its reads and a
 * failure of either is the reminder's partial state rather than the view's.
 *
 * **What waits for an answer is read with the list** (task 289), although the notice is not the list's: arriving later
 * it would push the toolbar and the table down under a reader's hand. The tabs above ask for the same two lists, so it
 * costs no read of its own.
 *
 * **Since task 116.6 an advisory firm's half** (`firm-staff.ts`): its clients and its people's scopes are read beside
 * the list, after the membership says it is a firm — the membership is the global tier's cached read, so the two
 * reads start with the list's — and the provider carries them to the *Clients* column, the row's control and the
 * dialogue. A failure of either is the column's partial state, never the list's. **Since task 245.3 a monitoring
 * organization's officers the same way** (`monitorRegion`): its clients and its officers' limits, *all clients* where no
 * limit names an officer — and not the reminder, a monitor holding no report.
 */
export async function PeopleSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const moved = movedPanelHref({ get: (name) => single(params[name]) });
  if (moved !== null) redirect({ href: moved, locale: await getLocale() });

  const view = readAccessView(params);
  const [read, session, firm, requests] = await Promise.all([
    readOrganizationAccess(view),
    readSession(),
    readFirm(),
    readAccessRequests(),
  ]);

  let body: ReactNode;
  if (read.status === ACCESS_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <AccessNotPermitted />;
  } else if (read.status === ACCESS_READ.UNREACHABLE) {
    body = <AccessUnreachable />;
  } else {
    body = (
      <AccessProvider>
        <PeopleProvider
          page={read.page}
          view={view}
          seats={usageRegion(read.seats)}
          firm={firm}
          selfAccountId={session?.account.id ?? null}
        >
          <WaitingNotice requests={waitingRequests(requests)} />
          <AccessBoard />
          {/* Dialogues over the list, each open while the address says so; where they sit here is
              only where they mount. */}
          <InviteMember />
          <RoleMember />
          {/* Task 116.6: an advisory firm's colleague's clients — a firm holds no report, so it is offered no reminder; and
              since task 245.3 a monitoring organization's officer's, for the same reason. */}
          <ClientsMember />
          {/* A region of its own, under its own boundary: the list does not wait on its reads. */}
          {firm.arm === FIRM_ARM.NOT_FIRM ? (
            <Suspense fallback={<RemindLoading />}>
              <RemindSection />
            </Suspense>
          ) : null}
        </PeopleProvider>
      </AccessProvider>
    );
  }

  return (
    <>
      <AccessPolling readFailed={read.status === ACCESS_READ.UNREACHABLE} />
      {body}
    </>
  );
}

/** One value of a parameter the address may repeat. */
const single = (value: string | string[] | undefined): string | null =>
  (Array.isArray(value) ? value[0] : value) ?? null;

/**
 * The firm region (task 116.6), or a monitoring organization's officer half (task 245.3): nothing read for an
 * organization that reports for itself.
 */
async function readFirm(): Promise<FirmRegion> {
  const membership = await readActiveMembership();
  if (isMonitor(membership)) return monitorRegion({ staff: await readMonitorStaff() });
  const firm = isFirm(membership);
  return firmRegion({ firm, staff: firm ? await readFirmStaff() : null });
}
