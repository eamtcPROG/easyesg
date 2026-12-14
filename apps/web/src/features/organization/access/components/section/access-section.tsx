import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { readFirmStaff } from '@/server/data/firm-staff';
import { isFirm, isMonitor } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitorStaff } from '@/server/data/monitor';
import { readSession } from '@/server/session/session';
import { ACCESS_READ, readOrganizationAccess } from '@/server/data/organization-access';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { readAccessView } from '../../tools/access';
import { FIRM_ARM, firmRegion, monitorRegion, type FirmRegion } from '../../tools/firm-staff';
import { usageRegion } from '@/lib/usage-region';
import { AccessBoard } from '../board/section/access-board';
import { AccessProvider } from '../shared/access-context';
import { ACCESS_MESSAGES } from '../shared/access-messages';
import { ClientsMember } from '../clients/section/clients-member';
import { InviteMember } from '../invite/section/invite-member';
import { RemindSection } from '../remind/section/remind-section';
import { RemindLoading } from '../remind/section/remind-loading';
import { SeatCounter } from '../heading/seat-counter';
import { SupportGrantsSection } from '../support/section/support-grants-section';
import { SupportGrantsLoading } from '../support/section/support-grants-loading';
import { AdvisorAccessSection } from '../advisor/section/advisor-access-section';
import { AdvisorAccessLoading } from '../advisor/section/advisor-access-loading';
import { MonitorAccessSection } from '../monitor/section/monitor-access-section';
import { MonitorAccessLoading } from '../monitor/section/monitor-access-loading';
import { AccessPoll } from '../poll/access-poll';
import styles from '../styles/access.module.css';

/**
 * S-16's one region: the view parsed off the address, the read it decides, and which of §8.1's
 * arms applies (UC-59 … UC-64; cut out of the route by task 134's parent-close review).
 *
 * **Sequential, and the dependency is real** (task 131): the filter, the order and the page are the
 * API's, so the request cannot be made until the view is parsed — `async-parallel` is about
 * *independent* work. **No clock here**: the standing is derived by the database in the same
 * statement that filters and orders on it. **One provider over BOTH regions** (28 Aug 2026): it
 * used to sit inside `AccessBoard`, which left the invitation — a panel then, a dialogue since 28 Sep
 * 2026 — holding an outcome of its own that nothing else could clear. The screen holds one notice; each region renders it only when it is
 * theirs. **The seat region is computed here, once** (task 142): the counter beside the heading and
 * the invitation's arm read the same value, so they cannot disagree about whether the organization
 * is full — and the counter renders only on the ready arm, since a refused or failed read has no
 * count to state. **The reminder is a region of its own** (task 50.3, `remind-section.tsx`): it
 * reads under its own boundary inside the provider, so the list does not wait on its reads and a
 * failure of either is the reminder's partial state rather than the screen's. **Its poll sits above the arms** (task 149,
 * `access-poll.tsx`), keyed to the session's active organization — the membership read the global tier already made
 * in this request — so an `access.changed` frame for another organization moves nothing. **Since task 238
 * *Support access* follows the people** (`support/`): the organization's grants to support and every read under them,
 * a region under its own boundary like the reminder, on the ready arm because only an administrator reaches it.
 * **Since task 116.6 an advisory firm's half** (`firm-staff.ts`): its clients and its people's scopes are read beside
 * the list, after the membership says it is a firm — the membership is the global tier's cached read, so the two
 * reads start with the list's — and the provider carries them to the *Clients* column, the row's control and the
 * dialogue. A failure of either is the column's partial state, never the list's. **Since task 245.3 a monitoring
 * organization's officers the same way** (`monitorRegion`): its clients and its officers' limits, *all clients* where no
 * limit names an officer — and neither the reminder nor *Advisor access*, a monitor holding no report. **Since task 119 *Advisor access***
 * (`advisor/`): the firms that asked this organization for access or hold it, with the access code — a region under its
 * own boundary between the people and support, drawn for an organization that reports for itself, never for a firm.
 * **Since task 246 *Monitoring access*** (`monitor/`) below it, for the same organizations and under its own boundary.
 */
export async function AccessSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const view = readAccessView(await searchParams);
  const [read, membership, session, firm, t] = await Promise.all([
    readOrganizationAccess(view),
    readActiveMembership(),
    readSession(),
    readFirm(),
    getTranslations(ACCESS_MESSAGES),
  ]);

  let body: ReactNode;
  let counter: ReactNode = null;
  if (read.status === ACCESS_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = (
      <Callout
        intent={CALLOUT_INTENT.WARNING}
        title={t('error.permission.title')}
        action={
          <TextLink asChild>
            <Link href={ROUTES.HOME}>{t('error.permission.action')}</Link>
          </TextLink>
        }
      >
        {t('error.permission.body')}
      </Callout>
    );
  } else if (read.status === ACCESS_READ.UNREACHABLE) {
    body = (
      <Callout
        intent={CALLOUT_INTENT.ERROR}
        title={t('error.unreachable.title')}
        // The body already says to reload, which is this screen's whole remedy.
        action={null}
      >
        {t('error.unreachable.body')}
      </Callout>
    );
  } else {
    const seats = usageRegion(read.seats);
    counter = <SeatCounter region={seats} />;
    body = (
      <AccessProvider
        page={read.page}
        view={view}
        seats={seats}
        firm={firm}
        selfAccountId={session?.account.id ?? null}
      >
        <AccessBoard />
        {/* Two dialogues over the list, each open while the address says so; where they sit here is
            only where they mount. */}
        <InviteMember />
        {/* Task 116.6: an advisory firm's colleague's clients — a firm holds no report, so it is offered no reminder; and
            since task 245.3 a monitoring organization's officer's, for the same reason. */}
        <ClientsMember />
        {/* A region of its own, under its own boundary: the list does not wait on its reads. */}
        {firm.arm === FIRM_ARM.NOT_FIRM ? (
          <Suspense fallback={<RemindLoading />}>
            <RemindSection />
          </Suspense>
        ) : null}
        {/* Task 119: the advisory firms that asked for access or hold it — an organization that reports for itself only,
            since a firm is never a client; under its own boundary, like the reminder. */}
        {firm.arm === FIRM_ARM.NOT_FIRM ? (
          <Suspense fallback={<AdvisorAccessLoading />}>
            <AdvisorAccessSection />
          </Suspense>
        ) : null}
        {/* Task 246: the monitoring organizations that asked to follow the reporting or may — like *Advisor access*, an
            organization that reports for itself only, under its own boundary. */}
        {firm.arm === FIRM_ARM.NOT_FIRM ? (
          <Suspense fallback={<MonitorAccessLoading />}>
            <MonitorAccessSection view={view} />
          </Suspense>
        ) : null}
        {/* Task 238: every grant to support and every read under it, beneath the people — under its own boundary too. */}
        <Suspense fallback={<SupportGrantsLoading />}>
          <SupportGrantsSection view={view} />
        </Suspense>
      </AccessProvider>
    );
  }

  return (
    <div className={styles.screen}>
      {membership ? (
        <AccessPoll
          organizationId={membership.organizationId}
          readFailed={read.status === ACCESS_READ.UNREACHABLE}
        />
      ) : null}
      <div className={styles.header}>
        <hgroup>
          <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
          <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
        </hgroup>
        {counter}
      </div>
      {body}
    </div>
  );
}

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
