import type { MonitorRelationship } from '../models/monitor-relationship.model';

/**
 * What an officer of a monitoring organization reads of its roster (FR-214 behaviour 2, 3; FR-216 AC-3; §12.5.6's
 * task-245 row (8), (12)): with no limit, every relationship; with one, the relationships to the clients it names — so
 * never a waiting request, which names no client yet. Order is kept.
 */
export const officerView = (input: {
  readonly relationships: readonly MonitorRelationship[];
  readonly limit: readonly string[] | null;
}): readonly MonitorRelationship[] => {
  const { limit } = input;
  if (limit === null) return input.relationships;
  const assigned = new Set(limit);
  return input.relationships.filter(
    (relationship) => relationship.clientOrganizationId !== null && assigned.has(relationship.clientOrganizationId),
  );
};
