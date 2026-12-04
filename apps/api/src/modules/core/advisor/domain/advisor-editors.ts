import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { ADVISOR_ENTRY, type AdvisorEntryPath } from '../models/advisor-entry.model';
import { judgeAdvisorEntry } from './advisor-entry';

/** One firm member's way into a client, as the worker reads it for every member of every firm at once. */
export interface MemberEntryPath {
  readonly accountId: string;
  readonly path: AdvisorEntryPath;
}

/**
 * The firm members who hold edit access to some of a client's entities today, through a relationship (task 121.2;
 * UC-169, UC-170, UC-171; 182/135). **The entry judge decides it, and nothing else does**: a member holds edit access
 * where `judgeAdvisorEntry` over their own paths enters the client as `editor` with a grant naming one of the entities —
 * so a notice reaches exactly the people who could open the report it is about, and a viewer, a member outside their
 * staff scope, a grant past its last day or a grant of no entity reaches none.
 */
export function advisorEditors(input: {
  readonly paths: readonly MemberEntryPath[];
  readonly entityIds: readonly string[];
  readonly now: Date;
}): readonly string[] {
  const pathsOf = new Map<string, AdvisorEntryPath[]>();
  for (const { accountId, path } of input.paths) pathsOf.set(accountId, [...(pathsOf.get(accountId) ?? []), path]);

  const editors: string[] = [];
  for (const [accountId, paths] of pathsOf) {
    const entry = judgeAdvisorEntry({ paths, now: input.now });
    if (entry.kind !== ADVISOR_ENTRY.ENTERED || entry.role !== MEMBERSHIP_ROLE.EDITOR) continue;
    if (entry.entityScope.some((entityId) => input.entityIds.includes(entityId))) editors.push(accountId);
  }
  return editors.sort();
}
