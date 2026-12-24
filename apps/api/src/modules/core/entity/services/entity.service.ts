import { Inject, Injectable } from '@nestjs/common';
import { commaSeparatedKeys } from '@api/contracts/types/comma-separated';

import { requestLocale } from '@api/infrastructure/persistence/request-context';
import { supersededCount } from '../domain/nace-code';
import { ENTITY_STATUS, type ReportingEntity, type ReportingEntityAsRead } from '../models/reporting-entity.model';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '../interfaces/reporting-entity-store.interface';
import { EntityNotFoundError } from '../errors/entity.errors';
import {
  ManageReportingEntity,
  type ArchiveEntityCommand,
  type CreateEntityCommand,
  type UpdateEntityCommand,
} from '../use-cases/manage-reporting-entity.use-case';
// **A value import, not `import type`.** Nest resolves a constructor dependency from
// `design:paramtypes`, which TypeScript emits from the *value* graph — an erased type-only import
// leaves `Function` in the metadata and the provider cannot be found. It fails at boot with
// "dependency at index 1", nowhere near the import that caused it. `NaceCodeMatch` stays a type
// import because it is one; the class has to be here.
import { NaceCodeLookup } from '../use-cases/search-nace-codes.use-case';
import type { NaceCodeMatch } from '../models/reporting-entity.model';

/**
 * The Nest-aware seam between `EntitiesController` and the use case (house rule: controllers call
 * services, services call use cases).
 *
 * The reads go straight to the store because there is no use case in them — RLS scopes the
 * statement, no rule applies, and a class wrapping one query would be the pass-through CLAUDE.md
 * warns about rather than the seam it requires. The writes carry UC-52, UC-53 and UC-55, which is
 * where `ManageReportingEntity` earns its place.
 *
 * **Every entity it answers says how many of its activity codes need checking** (task 297), measured here against the
 * revision in force once per request: the record holds what was chosen and when, and whether that is still the
 * classifier's current word changes on a date with no write.
 */
@Injectable()
export class EntityService {
  constructor(
    private readonly manage: ManageReportingEntity,
    private readonly naceCodes: NaceCodeLookup,
    @Inject(REPORTING_ENTITY_STORE) private readonly store: ReportingEntityStore,
  ) {}

  /**
   * S-13's activity picker (task 30.4.1): the codes a record already holds, when the query names any, else what matches
   * the words typed. Read here from the query as given (Stage 4's close review moved the reading out of the controller).
   *
   * **`codes` wins where both are sent**, rather than combining them. They are two questions — *what matches this text*
   * and *what do these mean* — and a route that answered both at once would return a list whose order means nothing,
   * since one flow answers in classifier order and the other in the caller's.
   *
   * **The locale is resolved here and not taken from the wire**, which is `AccountService`'s rule: the request's
   * negotiated `Accept-Language` (OQ-46) is ambient context, and a locale a caller could name would let one ask for
   * another reader's language — harmless here, and the same shape as an account id in a query string, which is exactly
   * what this layer exists to prevent.
   */
  activityCodes(input: { readonly query: string; readonly codes: unknown; readonly limit: number }): Promise<NaceCodeMatch[]> {
    const codes = commaSeparatedKeys({ raw: input.codes });
    const locale = requestLocale();
    return codes.length > 0
      ? this.naceCodes.resolve({ codes, locale })
      : this.naceCodes.search({ query: input.query, limit: input.limit, locale });
  }

  async list(): Promise<ReportingEntityAsRead[]> {
    return this.asRead(await this.store.listEntities());
  }

  async view(entityId: string): Promise<ReportingEntityAsRead> {
    const entity = await this.store.findEntity(entityId);
    if (!entity) throw new EntityNotFoundError();
    return this.oneAsRead(entity);
  }

  async create(command: CreateEntityCommand): Promise<ReportingEntityAsRead> {
    return this.oneAsRead(await this.manage.create(command));
  }

  async update(command: UpdateEntityCommand): Promise<ReportingEntityAsRead> {
    return this.oneAsRead(await this.manage.update(command));
  }

  private async oneAsRead(entity: ReportingEntity): Promise<ReportingEntityAsRead> {
    const [read] = await this.asRead([entity]);
    return read;
  }

  private async asRead(entities: readonly ReportingEntity[]): Promise<ReportingEntityAsRead[]> {
    const inForce = await this.naceCodes.revisionInForce();
    return entities.map((entity) => ({
      ...entity,
      activitiesToReview:
        inForce === null || entity.status === ENTITY_STATUS.ARCHIVED
          ? 0
          : supersededCount({ codes: entity.naceCodes, inForce }),
    }));
  }

  archive(command: ArchiveEntityCommand): Promise<void> {
    return this.manage.archive(command);
  }
}
