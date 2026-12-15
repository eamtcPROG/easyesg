import { RELATIONSHIP_NOTICE } from '@api/contracts/advisor-relationship-notice';
import type { Clock } from '@api/contracts/clock.port';
import { ENTITLEMENT_DECISION_KIND, type EntitlementDecision, type EntitlementPort } from '@api/contracts/entitlement.port';
import { EntitlementNotGrantedError, EntitlementQuotaExceededError } from '@api/app/filters/entitlement.errors';
import { holdsReports } from '@api/modules/core/organization/domain/organization-type';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { CLIENT_QUOTA_ENTITLEMENT_KEY } from '../constants/advisor.constants';
import { REQUEST_OUTCOME, refusalOf, type RequestOutcome } from '../domain/request-outcome';
import {
  AdvisorRequestThrottledError,
  AdvisorRequestsUnavailableError,
  RelationshipAlreadyOpenError,
} from '../errors/advisor.errors';
import type { AdvisorClientCandidate, AdvisorClientDirectory } from '../interfaces/advisor-client-directory.interface';
import type { AdvisorRequestStore } from '../interfaces/advisor-request-store.interface';
import type { AdvisorRequestThrottle } from '../interfaces/advisor-request-throttle.interface';
import type { AccessCodeStore } from '../interfaces/access-code-store.interface';
import { accessCodeHash } from '../domain/access-code';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import { admitFirm } from './admit-firm';

/** An organization the request may create a relationship to, with the name the relationship copies. */
type Candidate = Pick<AdvisorClientCandidate, 'organizationId' | 'name'>;

/**
 * How the firm identifies the client (182/145; OQ-26 (3)): an Organization Administrator's account address, as the firm
 * typed it, or a code the client generated on S-16 (task 119.5). Exactly one — the DTO refuses both and neither.
 */
export type RequestAdvisorAccessCommand = { readonly email: string } | { readonly code: string };

/**
 * UC-198 — the firm's Advisor Administrator asks a client for access by its administrator's address (FR-192; task
 * 116.7). Creates one `pending` relationship to each organization the address's account administers whose type holds
 * reports (§12.5.6's task-116 row (5), (6)), each judged on its own for an open relationship, the throttle and the
 * client quota, and **answers the same whatever it created** (182/145): only where the address named a client and none
 * took a relationship does a refusal surface (`refusalOf`). The notice to the client is 121.1's.
 *
 * **By a code** (task 119.5; §12.5.6's task-119 row (3)) the one organization it names is the candidate, judged as an
 * address's is. **The code is spent before the judging, on the request's own transaction**: a refusal is thrown, which
 * rolls the spending back with everything else the request wrote, so a code is spent only by the relationship it
 * creates. A code naming nothing, ended or spent is no candidate, and the answer is the same as for a match.
 *
 * **A quota refusal is judged before each creation, under the firm's lock** — the roster as it stands plus the one this
 * would add — so no creation is undone and two requests of one firm cannot both take the last place.
 */
export class RequestAdvisorAccess {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly directory: AdvisorClientDirectory,
    private readonly store: AdvisorRequestStore,
    private readonly throttle: AdvisorRequestThrottle,
    private readonly entitlements: EntitlementPort,
    private readonly codes: AccessCodeStore,
    private readonly announcements: RelationshipAnnouncements,
    private readonly now: Clock,
  ) {}

  async execute(command: RequestAdvisorAccessCommand): Promise<void> {
    const firm = await admitFirm(this.organizations);

    const windowMs = this.throttle.windowMs();
    if (windowMs === null) throw new AdvisorRequestsUnavailableError();

    const candidates = (await this.identify(command)).filter((candidate) => candidate.organizationId !== firm.id);
    if (candidates.length === 0) return;

    await this.store.lockFirm();
    let held = await this.store.countOpen();
    let denial: EntitlementDecision | null = null;
    const outcomes: RequestOutcome[] = [];

    for (const candidate of candidates) {
      const outcome = await this.judge({ candidate, windowMs, held, firmId: firm.id });
      if (outcome.kind === REQUEST_OUTCOME.CREATED) held += 1;
      if (outcome.denial !== undefined) denial = outcome.denial;
      outcomes.push(outcome.kind);
    }

    const refusal = refusalOf(outcomes);
    if (refusal === REQUEST_OUTCOME.OPEN) throw new RelationshipAlreadyOpenError();
    if (refusal === REQUEST_OUTCOME.THROTTLED) throw new AdvisorRequestThrottledError();
    if (refusal === REQUEST_OUTCOME.OVER_QUOTA && denial !== null) {
      // A deny carrying a ceiling is a quota's; anything else is the plan not holding the capability at all (54.2 (4)).
      if (denial.limit === undefined) throw new EntitlementNotGrantedError({ upgradePathKey: denial.upgradePathKey });
      throw new EntitlementQuotaExceededError({
        limit: denial.limit,
        used: denial.used ?? held + 1,
        upgradePathKey: denial.upgradePathKey,
      });
    }
  }

  /**
   * Who the command names that may be a client: every organization an address's account administers whose type holds
   * reports (§12.5.6's task-116 row (6)), or the one a live code names — generated only by such an organization
   * (`GenerateAccessCode`), so it needs no second look.
   */
  private async identify(command: RequestAdvisorAccessCommand): Promise<readonly Candidate[]> {
    if ('email' in command) {
      return (await this.directory.administeredBy({ email: command.email })).filter((candidate) =>
        holdsReports(candidate.type),
      );
    }
    const named = await this.codes.spend({ codeHash: accessCodeHash(command.code) });
    return named === null ? [] : [{ organizationId: named.organizationId, name: named.organizationName }];
  }

  private async judge(input: {
    readonly candidate: Candidate;
    readonly windowMs: number;
    readonly held: number;
    readonly firmId: string;
  }): Promise<{ readonly kind: RequestOutcome; readonly denial?: EntitlementDecision }> {
    const clientOrganizationId = input.candidate.organizationId;
    if (await this.store.hasOpen({ clientOrganizationId })) return { kind: REQUEST_OUTCOME.OPEN };

    const last = await this.store.lastRequestedAt({ clientOrganizationId });
    if (last !== null && this.now().getTime() - last.getTime() < input.windowMs) {
      return { kind: REQUEST_OUTCOME.THROTTLED };
    }

    const decision = await this.entitlements.check({
      organizationId: input.firmId,
      key: CLIENT_QUOTA_ENTITLEMENT_KEY,
      held: input.held + 1,
    });
    if (decision.kind === ENTITLEMENT_DECISION_KIND.DENY) return { kind: REQUEST_OUTCOME.OVER_QUOTA, denial: decision };

    const relationshipId = await this.store.createPending({ clientOrganizationId, clientName: input.candidate.name });
    if (relationshipId === null) return { kind: REQUEST_OUTCOME.OPEN };
    await this.announcements.announce({
      relationshipId,
      firmOrganizationId: input.firmId,
      clientOrganizationId,
      notice: RELATIONSHIP_NOTICE.REQUESTED,
      expiresOn: null,
      daysRemaining: 0,
    });
    return { kind: REQUEST_OUTCOME.CREATED };
  }
}
