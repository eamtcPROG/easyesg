import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { ADVISOR_ENTRY, type AdvisorClientPath } from '../models/advisor-entry.model';
import { isUsablePath, judgeAdvisorEntry } from './advisor-entry';

/** A client a person may enter today, as `GET /memberships` lists it beside their memberships (task 118.2). */
export interface EnterableClient {
  readonly clientOrganizationId: string;
  readonly clientName: string | null;
  /** The role carried into the client — the entry's own answer (§12.5.6's task-117 row (3)). */
  readonly role: MembershipRole;
  /** The firms the person reaches it through, by name — every firm whose path is usable. */
  readonly firms: readonly { readonly organizationId: string; readonly organizationName: string }[];
  /** The latest usable relationship: the entry's id, and its grant the moment access began. */
  readonly relationshipId: string;
  readonly grantedAt: Date;
}

/**
 * The clients a person may enter today (task 118.2; §12.5.6's task-118 row (1)), **judged per client by the entry's
 * own judge**, so the switcher offers exactly what `PUT /session/organization` and `AuthGuard` would admit — a staff
 * member's list cut to their scope, an administrator's every enterable client. A client the person is a direct member
 * of is left out: the membership wins (task-117 row (5)) and is listed as itself. In the order the client names read.
 */
export function enterableClients(input: {
  readonly paths: readonly AdvisorClientPath[];
  /** The organizations the person is a direct member of. */
  readonly memberOf: ReadonlySet<string>;
  readonly now: Date;
}): readonly EnterableClient[] {
  const byClient = new Map<string, AdvisorClientPath[]>();
  for (const path of input.paths) {
    if (input.memberOf.has(path.clientOrganizationId)) continue;
    byClient.set(path.clientOrganizationId, [...(byClient.get(path.clientOrganizationId) ?? []), path]);
  }

  const clients: EnterableClient[] = [];
  for (const [clientOrganizationId, paths] of byClient) {
    const entry = judgeAdvisorEntry({ paths, now: input.now });
    if (entry.kind !== ADVISOR_ENTRY.ENTERED) continue;
    const usable = paths
      .filter((path) => isUsablePath({ path, now: input.now }))
      .sort((a, b) => b.relationship.stateChangedAt.getTime() - a.relationship.stateChangedAt.getTime());
    clients.push({
      clientOrganizationId,
      clientName: usable[0].clientName,
      role: entry.role,
      firms: usable
        .map((path) => ({ organizationId: path.firmOrganizationId, organizationName: path.firmName }))
        .sort((a, b) => a.organizationName.localeCompare(b.organizationName)),
      relationshipId: usable[0].relationshipId,
      grantedAt: usable[0].relationship.stateChangedAt,
    });
  }
  return clients.sort((a, b) => (a.clientName ?? '').localeCompare(b.clientName ?? ''));
}

