import type { Clock } from '@api/contracts/clock.port';
import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import type { MonitorEntryPaths } from '@api/modules/core/monitor/interfaces/monitor-entry-paths.interface';
import type { ReportOpeningRecorder } from '@api/modules/core/monitor/interfaces/report-opening-recorder.interface';
import { CLIENT_ENTRY, judgeClientEntry } from '../domain/client-entry';
import { MembershipNotHeldError } from '../errors/membership.errors';
import type { SessionOrganizationStore } from '../interfaces/session-organization-store.interface';

export interface SwitchActiveOrganizationCommand {
  /** The signed-in account — ambient, resolved by the service, never taken from the wire. */
  readonly accountId: string;
  /** The session asking — ambient too, so a caller cannot name which session to move. */
  readonly sessionId: string;
  /** The organization to act for from the next request on. */
  readonly organizationId: string;
}

/**
 * UC-16's *switch* half (FR-12; task 83.1), and since task 117.1 UC-205's entry: the session acts for the organization
 * chosen, from its next request on.
 *
 * `design_spec.md` OQ-6 gives the behaviour to the global-tier switcher, and S-37 asks for it where
 * no organization is chosen; both reach this. **Nothing is reissued**: the access token names the
 * session and nothing of authorization consequence (AD-12), and `AuthGuard` reads the session's
 * choice on every request — so writing it is the whole of switching.
 *
 * **A membership first, in one statement**: whether the account may act for the organization is decided by the
 * store's write, the only form in which the check and the write cannot disagree; a membership wins over any firm's
 * relationship (§12.5.6's task-117 row (5)). **Then a client through a firm** (FR-199): the person's paths into it,
 * judged by the guard's own `judgeAdvisorEntry`, so a choice the guard would refuse is refused here with the same
 * standing and moves nothing. With neither a membership nor a path, one answer — 404 — as before, so the switch says
 * nothing about which organization ids exist.
 *
 * **Since task 248.1 a client through a monitor too**, judged with the firm's paths by `judgeClientEntry`: an entry in the
 * `monitor` role first **records one opening per report it reads**, on the recorder's own transaction, and only then
 * points the session — so an entry the record refuses moves nothing, and no session reads a report unrecorded
 * (§12.5.6's task-248 row (2)).
 */
export class SwitchActiveOrganization {
  constructor(
    private readonly store: SessionOrganizationStore,
    private readonly paths: AdvisorEntryPaths,
    private readonly monitorPaths: MonitorEntryPaths,
    private readonly openings: ReportOpeningRecorder,
    private readonly now: Clock,
  ) {}

  async execute(command: SwitchActiveOrganizationCommand): Promise<void> {
    const pointed = await this.store.pointSessionAt({
      sessionId: command.sessionId,
      accountId: command.accountId,
      organizationId: command.organizationId,
    });
    if (pointed) return;

    const into = { accountId: command.accountId, clientOrganizationId: command.organizationId };
    const [advisorPaths, monitorPaths] = await Promise.all([this.paths.pathsInto(into), this.monitorPaths.pathsInto(into)]);
    if (advisorPaths.length === 0 && monitorPaths.length === 0) throw new MembershipNotHeldError();

    const entry = judgeClientEntry({ advisorPaths, monitorPaths, now: this.now() });
    if (entry.kind === CLIENT_ENTRY.REFUSED) throw entry.refusal;

    if (entry.openings.length > 0) {
      await this.openings.record({
        clientOrganizationId: command.organizationId,
        officerAccountId: command.accountId,
        openings: entry.openings,
      });
    }

    const entered = await this.store.pointSessionAtClient({
      sessionId: command.sessionId,
      accountId: command.accountId,
      organizationId: command.organizationId,
    });
    if (!entered) throw new MembershipNotHeldError();
  }
}
