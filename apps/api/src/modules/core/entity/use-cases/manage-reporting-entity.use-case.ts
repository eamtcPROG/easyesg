import { validateIdno, validateLei } from '@easyesg/validation';
import type { DomainError } from '@api/app/filters/domain.error';
import type { Clock } from '@api/contracts/clock.port';
import type { OrganizationVocabulary } from '@api/modules/core/organization/interfaces/organization-vocabulary.interface';
import { naceCodeKey, naceCodeOf } from '@api/modules/core/organization/models/nace-code.model';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { holdsReports } from '@api/modules/core/organization/domain/organization-type';
import { OrganizationHoldsNoReportsError } from '@api/modules/core/organization/errors/organization.errors';
import {
  CONSOLIDATION_BASIS,
  ENTITY_STATUS,
  type ConsolidationBasis,
  type NewConsolidationMember,
  type NewReportingEntity,
  type ReportingEntity,
  type ReportingEntityPatch,
} from '../models/reporting-entity.model';
import { missingDetails, type EntityDetails } from '../domain/missing-details';
import type { EntitySnapshotRefresh } from '@api/modules/core/period/interfaces/entity-snapshot-refresh.interface';
import type { ReportingEntityStore } from '../interfaces/reporting-entity-store.interface';
import {
  ConsolidationBoundaryEmptyError,
  EntityArchivedError,
  EntityNotFoundError,
  IdnoCheckDigitsError,
  IdnoMalformedError,
  LegalFormUnknownError,
  LeiCheckDigitsError,
  LeiMalformedError,
  MemberIdnoCheckDigitsError,
  MemberIdnoMalformedError,
  MemberLeiCheckDigitsError,
  MemberLeiMalformedError,
  NaceCodeUnknownError,
} from '../errors/entity.errors';

export interface CreateEntityCommand {
  readonly entity: NewReportingEntity;
}
export interface UpdateEntityCommand {
  readonly entityId: string;
  readonly patch: ReportingEntityPatch;
}
export interface FillEntityCommand {
  readonly entityId: string;
  readonly details: EntityDetails;
}
export interface ArchiveEntityCommand {
  readonly entityId: string;
}

/**
 * UC-52, UC-53 and UC-55 — create, edit and archive a reporting entity (FR-17, FR-18, FR-20).
 *
 * **One class for the three, because they share the one rule that is not bookkeeping**: an activity
 * code is admitted against the classifier registered for the *organization's* country, and both
 * writes need it. Splitting them into three classes would put `admitNaceCodes` in a helper each
 * imports, which is the same coupling with an extra file.
 *
 * **The country comes from the organization, not from the entity**, and that is worth stating: an
 * entity has sites which may be anywhere, but the classifier that governs its activity codes is the
 * one its organization is registered under. Reading it per call keeps a country change (UC-50)
 * applying to the next entity edit without anything having to invalidate a cache.
 *
 * **A save carries the entity into the periods whose B1 has not been opened** (FR-27 as amended 30 Sep 2026, task
 * 180.2): once the record is written, `EntitySnapshotRefresh` re-takes their snapshot in the same transaction, so a
 * reader who fills the company in after opening a period finds it in B1. Neither a creation (no period yet) nor an
 * archive (the record is frozen, FR-20) has anything to carry.
 */
export class ManageReportingEntity {
  constructor(
    private readonly store: ReportingEntityStore,
    private readonly organizations: OrganizationStore,
    private readonly vocabulary: OrganizationVocabulary,
    private readonly snapshots: EntitySnapshotRefresh,
    private readonly now: Clock,
  ) {}

  async create(command: CreateEntityCommand): Promise<ReportingEntity> {
    // FR-190 behaviour 4 (task 116.1): an advisor organization holds no entities. First, because nothing about the
    // values sent can change the answer.
    const organization = await this.organizations.findBoundOrganization();
    if (organization !== null && !holdsReports(organization.type)) throw new OrganizationHoldsNoReportsError();

    admitIdentifiers({ identifiers: command.entity, refusals: ENTITY_REFUSALS });
    admitMemberIdentifiers(command.entity.consolidationMembers);
    // FR-19 on a new entity, which has no stored state for the rule to read: what it states is what it results in.
    admitBoundary({
      basis: command.entity.consolidationBasis,
      members: command.entity.consolidationMembers,
    });
    const naceCodes = await this.admitNaceCodes({ codes: command.entity.naceCodes, held: [] });
    await this.admitLegalForm(command.entity.legalForm);
    return this.store.create({ entity: { ...command.entity, naceCodes }, at: this.now() });
  }

  async update(command: UpdateEntityCommand): Promise<ReportingEntity> {
    const existing = await this.store.findEntity(command.entityId);
    if (!existing) throw new EntityNotFoundError();
    // FR-20: an archived entity's master data is frozen. Read still works — its reports have to
    // stay retrievable — so this is a refusal about state rather than about existence.
    if (existing.status === ENTITY_STATUS.ARCHIVED) throw new EntityArchivedError();

    admitIdentifiers({ identifiers: command.patch, refusals: ENTITY_REFUSALS });
    if (command.patch.consolidationMembers !== undefined) admitMemberIdentifiers(command.patch.consolidationMembers);
    const naceCodes =
      command.patch.naceCodes === undefined
        ? undefined
        : await this.admitNaceCodes({ codes: command.patch.naceCodes, held: existing.naceCodes });
    if (command.patch.legalForm !== undefined) await this.admitLegalForm(command.patch.legalForm);

    // FR-19, against the state the patch *results in* rather than the state it arrived at — the
    // same rule shape as the organization's legal form against its resulting country. Three
    // requests reach this refusal: setting the basis with no members stored, clearing the members
    // while the basis stands, and doing both at once.
    admitBoundary({
      basis:
        command.patch.consolidationBasis !== undefined
          ? command.patch.consolidationBasis
          : existing.consolidationBasis,
      members:
        command.patch.consolidationMembers !== undefined
          ? command.patch.consolidationMembers
          : existing.consolidationMembers,
    });

    const at = this.now();
    const patch = naceCodes === undefined ? command.patch : { ...command.patch, naceCodes };
    const updated = await this.store.update({ entityId: command.entityId, patch, at });
    if (!updated) throw await this.unwritten(command.entityId);
    await this.snapshots.followRecord({ reportingEntityId: command.entityId, at });
    return updated;
  }

  /**
   * UC-53's save, for the details a report brings with it (task 314; §12.5.6's task-314 row): **only what the record
   * lacks is written**, by the rules above and with the same following of its open periods. A record that lacks nothing
   * given is left alone, so its change trail gains no entry that changed nothing.
   */
  async fill({ entityId, details }: FillEntityCommand): Promise<void> {
    const entity = await this.store.findEntity(entityId);
    if (!entity) throw new EntityNotFoundError();
    const patch = missingDetails({ entity, details });
    if (Object.keys(patch).length > 0) await this.update({ entityId, patch });
  }

  async archive(command: ArchiveEntityCommand): Promise<void> {
    // Idempotent by refusal rather than by silence: archiving an archived entity is a mistake worth
    // reporting, and UC-55 has no un-archive, so it is never a step somebody repeats on purpose.
    const existing = await this.store.findEntity(command.entityId);
    if (!existing) throw new EntityNotFoundError();
    if (existing.status === ENTITY_STATUS.ARCHIVED) throw new EntityArchivedError();

    if (!(await this.store.archive({ entityId: command.entityId, at: this.now() }))) {
      throw await this.unwritten(command.entityId);
    }
  }

  /** Why a write found no active entity where the read before it had: archived in between, or gone. */
  private async unwritten(entityId: string): Promise<EntityArchivedError | EntityNotFoundError> {
    return (await this.store.findEntity(entityId)) === null ? new EntityNotFoundError() : new EntityArchivedError();
  }

  /**
   * A stated legal form must be in the vocabulary registered for the organization's country (§7.2) — the organization's
   * rule until task 177 moved the legal form here. `null` clears it and is always permitted: an entity whose form is not
   * decided yet is a state S-13 must be able to return to.
   */
  private async admitLegalForm(legalForm: string | null): Promise<void> {
    if (legalForm === null) return;

    const organization = await this.organizations.findBoundOrganization();
    if (!organization) throw new EntityNotFoundError();

    if (!(this.vocabulary.legalFormsFor(organization.countryCode) ?? []).includes(legalForm)) {
      throw new LegalFormUnknownError();
    }
  }

  /**
   * The submitted codes as they are stored — each with the classifier revision it is of, once each — where every one is
   * in the revision in force for the organization's country, **or is one the entity already holds** (task 297). An
   * earlier revision's code stays until the Administrator replaces it, so it never stops them saving something else;
   * one the entity does not hold is a new choice, and a new choice is made from the classifier in force. A code sent
   * without a revision is read as the one in force, which is all a caller choosing today can mean.
   *
   * **A country registering no classifier admits nothing**, which is deliberate rather than an
   * oversight: it is the same fail-closed answer `legalFormsFor` gives, and an organization can only
   * exist in a country that registers a legal-form vocabulary anyway (§7.2). A country adopting no revision is the same
   * answer. An empty `naceCodes`
   * is permitted — FR-17 does not require one, and an entity may be classified later.
   */
  private async admitNaceCodes(input: {
    readonly codes: readonly string[];
    readonly held: readonly string[];
  }): Promise<readonly string[]> {
    if (input.codes.length === 0) return [];

    const organization = await this.organizations.findBoundOrganization();
    if (!organization) throw new EntityNotFoundError();

    const { countryCode } = organization;
    const inForce = this.vocabulary.naceRevisionFor(countryCode);
    if (inForce === null) throw new NaceCodeUnknownError();
    const registered = this.vocabulary.naceCodesFor({ countryCode, revision: inForce });
    if (!registered) throw new NaceCodeUnknownError();

    const held = new Set(input.held);
    const admitted = new Set<string>();
    for (const text of input.codes) {
      const ref = naceCodeOf({ text, unqualified: inForce });
      const key = naceCodeKey(ref);
      if (!held.has(key) && !(ref.revision === inForce && registered.has(ref.code))) throw new NaceCodeUnknownError();
      admitted.add(key);
    }
    return [...admitted];
  }
}

/** What each of an identifier pair's two faults is refused with — the entity's own errors, or a subsidiary's. */
interface IdentifierRefusals {
  readonly idnoMalformed: () => DomainError;
  readonly idnoCheckDigits: () => DomainError;
  readonly leiMalformed: () => DomainError;
  readonly leiCheckDigits: () => DomainError;
}

const ENTITY_REFUSALS: IdentifierRefusals = {
  idnoMalformed: () => new IdnoMalformedError(),
  idnoCheckDigits: () => new IdnoCheckDigitsError(),
  leiMalformed: () => new LeiMalformedError(),
  leiCheckDigits: () => new LeiCheckDigitsError(),
};

/**
 * FR-16's identifiers, as submitted (task 175 moved them here from the organization's profile with the identifiers) —
 * and since task 215 each subsidiary's, which FR-19 records with the same two (the task-215 row).
 *
 * **Validated here rather than by a `@Matches` on the DTO**, so the shared rule in `packages/validation` is the only
 * implementation: S-13 shows the same verdict inline as the Administrator types (§9.8), and a second copy in a
 * decorator would be the drift that package exists to prevent. It also lets the refusal tell a malformed value from
 * one whose check digits disagree, which NFR-79 needs apart — one says retype it, the other go back to the register.
 * **The subsidiary's pair was the copy this paragraph warns of**: a request pattern judged its shape, so its check
 * digits were never read, until task 215 brought it here. One judgement serves both; only whose refusal it raises
 * differs.
 *
 * `null` clears an identifier and is always permitted; `undefined` leaves it alone.
 */
function admitIdentifiers(input: {
  readonly identifiers: { readonly idno?: string | null; readonly lei?: string | null };
  readonly refusals: IdentifierRefusals;
}): void {
  const { identifiers, refusals } = input;
  // `checkDigits` is `false` only when the shape passed, so each identifier's two refusals cannot overlap.
  if (identifiers.idno !== undefined && identifiers.idno !== null) {
    const verdict = validateIdno(identifiers.idno);
    if (!verdict.shape) throw refusals.idnoMalformed();
    if (verdict.checkDigits === false) throw refusals.idnoCheckDigits();
  }
  if (identifiers.lei !== undefined && identifiers.lei !== null) {
    const verdict = validateLei(identifiers.lei);
    if (!verdict.shape) throw refusals.leiMalformed();
    if (verdict.checkDigits === false) throw refusals.leiCheckDigits();
  }
}

/**
 * Every subsidiary a write sends, in the order sent, each refused by name (FR-19's behaviour 8). **A save sends the
 * whole boundary**, so an identifier stored before task 215 is judged again on the next save — task 188's consequence
 * on a second table (the Stage-2-close row's (5)) — and an IDNO is judged as one whatever the subsidiary's country,
 * Moldova's State Register alone issuing it.
 */
function admitMemberIdentifiers(members: readonly NewConsolidationMember[]): void {
  for (const member of members) {
    const subsidiary = { member: member.name };
    admitIdentifiers({
      identifiers: member,
      refusals: {
        idnoMalformed: () => new MemberIdnoMalformedError(subsidiary),
        idnoCheckDigits: () => new MemberIdnoCheckDigitsError(subsidiary),
        leiMalformed: () => new MemberLeiMalformedError(subsidiary),
        leiCheckDigits: () => new MemberLeiCheckDigitsError(subsidiary),
      },
    });
  }
}

/**
 * FR-19's rule, over the boundary a write results in: a consolidated basis names a boundary, and one with nothing
 * inside it names nothing, while every figure in the report would be bounded by it. **One function for the create and
 * the edit** — the create path carried no copy until task 176, and admitted exactly the boundary this refuses.
 */
function admitBoundary(boundary: {
  readonly basis: ConsolidationBasis | null;
  readonly members: readonly unknown[];
}): void {
  if (boundary.basis === CONSOLIDATION_BASIS.CONSOLIDATED && boundary.members.length === 0) {
    throw new ConsolidationBoundaryEmptyError();
  }
}
