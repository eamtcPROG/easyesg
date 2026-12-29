import type { OfferedYear } from './offered-years';
import { isChoosable } from './offered-years';
import type { CreationChoice, OfferedEntity } from './report-creation';

/**
 * What S-39 can keep of a choice — the address's when the screen opens, and the reader's own when they change company
 * (task 312). One function for both, so a year survives a change of company by the rule it survives a reload by.
 *
 * - **A single company is chosen for the reader**: there is nothing to ask (`design_spec.md` S-39).
 * - **A company the screen does not offer is no choice made** — archived since, or another organization's — **and its year
 *   goes with it**: a year asked for one company is not a year asked for another.
 * - **A year is kept only where a report can be started for it**, so a stale link never carries a year that has gained a
 *   report since to the confirm.
 */
export const honouredChoice = (input: {
  readonly asked: CreationChoice;
  readonly entities: readonly OfferedEntity[];
  /** The years offered once the company is settled (`offeredYears`). */
  readonly yearsOf: (entityId: string | undefined) => readonly OfferedYear[];
}): CreationChoice => {
  const { asked, entities, yearsOf } = input;
  const sole = entities.length === 1 ? entities[0].id : undefined;
  const entityId = sole ?? entities.find(({ id }) => id === asked.entityId)?.id;
  if (asked.entityId !== undefined && asked.entityId !== entityId) return { entityId, year: undefined };

  const year = yearsOf(entityId).find((offered) => offered.year === asked.year && isChoosable(offered))?.year;
  return { entityId, year };
};
