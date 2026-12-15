import type { MonitorClientPath } from '../models/monitor-entry.model';
import { isReadablePath } from './monitor-entry';

/** A client a person may enter through a monitor today, as `GET /memberships` lists it (task 248.1). */
export interface ReadableClient {
  readonly clientOrganizationId: string;
  readonly clientName: string;
  /** The monitors the person reads it through, by name — every monitor whose path admits them today. */
  readonly monitors: readonly { readonly organizationId: string; readonly organizationName: string }[];
  /** The latest readable relationship: the entry's id, and the moment its state last moved — the grant. */
  readonly relationshipId: string;
  readonly grantedAt: Date;
}

/**
 * The clients a person may enter through their monitors today (task 248.1; §12.5.6's task-248 row (a)), **judged per
 * path by the entry's own test**, so the switcher offers exactly what `PUT /session/organization` and `AuthGuard` would
 * admit: an officer's list cut to their assignment, and no client naming no report. A client the person is a direct
 * member of, or enters through a firm, is left out — each wins and is listed as itself. In the order the names read.
 */
export function readableClients(input: {
  readonly paths: readonly MonitorClientPath[];
  /** The organizations already listed — memberships and clients entered through a firm. */
  readonly listed: ReadonlySet<string>;
  readonly now: Date;
}): readonly ReadableClient[] {
  const byClient = new Map<string, MonitorClientPath[]>();
  for (const path of input.paths) {
    if (input.listed.has(path.clientOrganizationId) || !isReadablePath({ path, now: input.now })) continue;
    byClient.set(path.clientOrganizationId, [...(byClient.get(path.clientOrganizationId) ?? []), path]);
  }

  return [...byClient.entries()]
    .map(([clientOrganizationId, paths]) => {
      const latest = [...paths].sort(
        (a, b) => b.relationship.stateChangedAt.getTime() - a.relationship.stateChangedAt.getTime(),
      )[0];
      return {
        clientOrganizationId,
        clientName: latest.relationship.clientName,
        monitors: paths
          .map((path) => ({ organizationId: path.monitorOrganizationId, organizationName: path.monitorName }))
          .sort((a, b) => a.organizationName.localeCompare(b.organizationName)),
        relationshipId: latest.relationshipId,
        grantedAt: latest.relationship.stateChangedAt,
      };
    })
    .sort((a, b) => a.clientName.localeCompare(b.clientName));
}
