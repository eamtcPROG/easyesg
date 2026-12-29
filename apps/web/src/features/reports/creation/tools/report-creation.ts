import { ENTITY_STATUS, type ReportingEntity } from '@easyesg/contracts';
import { missingDetails, type CompanyDetail } from './company-details';

/**
 * The two choices S-39 keeps in its address (UX-4): the company and the year (task 312), read from it when the screen
 * opens and written back as each is made. Pure, so the parse and its inverse are one unit spec.
 *
 * **An address is a request, not an answer**: `honoured-choice.ts` decides what of it the screen can keep.
 */
export interface CreationChoice {
  readonly entityId?: string;
  readonly year?: number;
}

const ENTITY_PARAM = 'entity';
const YEAR_PARAM = 'year';

/** Four digits and nothing else: `2026.5`, `26` and an empty value name no fiscal year. */
const YEAR = /^\d{4}$/u;

/** A route's address as Next hands it to the server. */
type Address = Record<string, string | string[] | undefined>;

const firstOf = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** The choices an address names — a repeated key's first value, and `undefined` for one it does not name. */
export const creationChoice = (address: Address): CreationChoice => {
  const year = firstOf(address[YEAR_PARAM]) ?? '';
  return { entityId: firstOf(address[ENTITY_PARAM]), year: YEAR.test(year) ? Number(year) : undefined };
};

/** The query that carries a choice — `creationChoice`'s inverse, so what a press writes is what a reload reads. */
export const creationQuery = ({ entityId, year }: CreationChoice): string => {
  const query = new URLSearchParams();
  if (entityId !== undefined) query.set(ENTITY_PARAM, entityId);
  if (year !== undefined) query.set(YEAR_PARAM, String(year));
  return query.toString();
};

/** A company the screen offers to start a report for: the two fields its list draws, and what its record lacks (task 314). */
export interface OfferedEntity {
  readonly id: string;
  readonly name: string;
  readonly missing: readonly CompanyDetail[];
}

/**
 * The companies S-39 offers (FR-20; 182/14; §12.5.6's task-187 row): **active ones only, in the api's order**. An
 * archived one takes no new report, which the api refuses with `entity-archived`, so the list does not offer it — S-13 is
 * where it is still listed. `GET /entities` collates by name (OQ-61), and a second sort here would re-collate it.
 */
export const offeredEntities = (entities: readonly ReportingEntity[]): readonly OfferedEntity[] =>
  entities
    .filter((entity) => entity.status === ENTITY_STATUS.ACTIVE)
    .map((entity) => ({ id: entity.id, name: entity.name, missing: missingDetails(entity) }));
