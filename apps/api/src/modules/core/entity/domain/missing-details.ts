import type { ReportingEntity, ReportingEntityPatch } from '../models/reporting-entity.model';

/** What a report needs of its entity and may bring with it (task 314): the IDNO, the legal form and the activities. */
export type EntityDetails = Pick<ReportingEntityPatch, 'idno' | 'legalForm' | 'naceCodes'>;

/**
 * The details an entity's record holds none of, out of those given (FR-17 behaviour 11; §12.5.6's task-314 row (4)).
 *
 * **They fill and never replace.** Whoever sent them was shown an empty record, so one it has gained since is not theirs
 * to change here, and one given as nothing says nothing: clearing a detail is an edit of the record, on S-13.
 */
export const missingDetails = ({
  entity,
  details,
}: {
  readonly entity: Pick<ReportingEntity, 'idno' | 'legalForm' | 'naceCodes'>;
  readonly details: EntityDetails;
}): EntityDetails => ({
  ...(entity.idno === null && details.idno ? { idno: details.idno } : {}),
  ...(entity.legalForm === null && details.legalForm ? { legalForm: details.legalForm } : {}),
  ...(entity.naceCodes.length === 0 && details.naceCodes?.length ? { naceCodes: details.naceCodes } : {}),
});
