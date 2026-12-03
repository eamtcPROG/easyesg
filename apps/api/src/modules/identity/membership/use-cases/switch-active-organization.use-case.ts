import type { Clock } from '@api/contracts/clock.port';
import { judgeAdvisorEntry } from '@api/modules/core/advisor/domain/advisor-entry';
import { AdvisorAccessRefusedError } from '@api/modules/core/advisor/errors/advisor.errors';
import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import { ADVISOR_ENTRY } from '@api/modules/core/advisor/models/advisor-entry.model';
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
 */
export class SwitchActiveOrganization {
  constructor(
    private readonly store: SessionOrganizationStore,
    private readonly paths: AdvisorEntryPaths,
    private readonly now: Clock,
  ) {}

  async execute(command: SwitchActiveOrganizationCommand): Promise<void> {
    const pointed = await this.store.pointSessionAt({
      sessionId: command.sessionId,
      accountId: command.accountId,
      organizationId: command.organizationId,
    });
    if (pointed) return;

    const paths = await this.paths.pathsInto({
      accountId: command.accountId,
      clientOrganizationId: command.organizationId,
    });
    if (paths.length === 0) throw new MembershipNotHeldError();

    const entry = judgeAdvisorEntry({ paths, now: this.now() });
    if (entry.kind === ADVISOR_ENTRY.REFUSED) throw new AdvisorAccessRefusedError(entry.standing);

    const entered = await this.store.pointSessionAtClient({
      sessionId: command.sessionId,
      accountId: command.accountId,
      organizationId: command.organizationId,
    });
    if (!entered) throw new MembershipNotHeldError();
  }
}
