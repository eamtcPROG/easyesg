import type { Clock } from '@api/contracts/clock.port';
import { holdsReports } from '@api/modules/core/organization/domain/organization-type';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { accessCodeHash, formatAccessCode } from '../domain/access-code';
import { AccessCodeForFirmError, AdvisorCodesUnavailableError, RelationshipNotFoundError } from '../errors/advisor.errors';
import type { AccessCodeLifetime } from '../interfaces/access-code-lifetime.interface';
import type { AccessCodeStore } from '../interfaces/access-code-store.interface';

/** A code as its one reader is shown it: grouped for reading, and when it stops working. */
export interface GeneratedAccessCode {
  readonly code: string;
  readonly expiresAt: Date;
}

/**
 * UC-198's code — the client's Organization Administrator generates on S-16 a single-use code by which a firm
 * identifies the organization (FR-192; 182/145; task 119.5; §12.5.6's task-119 row (2), (3)). **It replaces the
 * organization's unused code**, lives for the configured lifetime, and is answered here once and stored only as its
 * hash (OQ-26 (7)). An organization whose type holds no reports is nobody's client (task-116 row (6)), so a firm is
 * refused one.
 */
export class GenerateAccessCode {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly codes: AccessCodeStore,
    private readonly lifetime: AccessCodeLifetime,
    private readonly now: Clock,
    /** The minting, a seam for the spec; `mintAccessCode` in the module. */
    private readonly mint: () => string,
  ) {}

  async execute(): Promise<GeneratedAccessCode> {
    const organization = await this.organizations.findBoundOrganization();
    if (organization === null) throw new RelationshipNotFoundError();
    if (!holdsReports(organization.type)) throw new AccessCodeForFirmError();

    const lifetimeMs = this.lifetime.lifetimeMs();
    if (lifetimeMs === null) throw new AdvisorCodesUnavailableError();

    const code = this.mint();
    const expiresAt = new Date(this.now().getTime() + lifetimeMs);
    await this.codes.replace({ codeHash: accessCodeHash(code), organizationName: organization.name, expiresAt });
    return { code: formatAccessCode(code), expiresAt };
  }
}
