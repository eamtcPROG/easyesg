import { judgeAdvisorEntry } from '@api/modules/core/advisor/domain/advisor-entry';
import { AdvisorAccessRefusedError } from '@api/modules/core/advisor/errors/advisor.errors';
import { ADVISOR_ENTRY, type AdvisorEntryPath } from '@api/modules/core/advisor/models/advisor-entry.model';
import { judgeMonitorEntry } from '@api/modules/core/monitor/domain/monitor-entry';
import { MonitoringAccessRefusedError } from '@api/modules/core/monitor/errors/monitor.errors';
import { MONITOR_ENTRY, type MonitorEntryPath } from '@api/modules/core/monitor/models/monitor-entry.model';
import { ACTING_ROLE, type ActingRole } from '../models/membership.model';

/**
 * Whether a person may enter a client they hold no membership in, through a firm or a monitor, and as what (tasks 117.1,
 * 248.1; FR-199, FR-225; `architecture.md` §12.5.6's task-117 and task-248 rows). `AuthGuard` judges every request into
 * a client by this and the switch judges the choice by it, so the two cannot disagree.
 *
 * **An advisor's path that enters wins over a monitor's** (the task-248 row (b)): it carries the firm role and the
 * grant's entities. A monitor's that enters carries the `monitor` role and the reports named to it, whose entities the
 * database derives. **Refused**, the refusal is the advisor's where the person has any advisor path, else the
 * monitor's — each the problem its own surface words.
 */
export type ClientEntry =
  | {
      readonly kind: typeof CLIENT_ENTRY.ENTERED;
      readonly role: ActingRole;
      /** An advisor's grant; absent for a monitor's entry, whose entities the database derives from its reports. */
      readonly entityScope?: readonly string[];
      /** A monitor's named reports; absent for an advisor's entry. */
      readonly reportScope?: readonly string[];
      /** The openings a monitor's entry records (the task-248 row (2)); none for an advisor's. */
      readonly openings: readonly { readonly monitorOrganizationId: string; readonly monitorName: string; readonly reportId: string }[];
    }
  | { readonly kind: typeof CLIENT_ENTRY.REFUSED; readonly refusal: AdvisorAccessRefusedError | MonitoringAccessRefusedError };

export const CLIENT_ENTRY = {
  ENTERED: 'entered',
  REFUSED: 'refused',
} as const;

/**
 * Judges the paths the person has into one client. The caller asks only where it found at least one path of either
 * kind — with none, the organization is simply not theirs — so a call with neither throws.
 */
export function judgeClientEntry(input: {
  readonly advisorPaths: readonly AdvisorEntryPath[];
  readonly monitorPaths: readonly MonitorEntryPath[];
  readonly now: Date;
}): ClientEntry {
  const advisor = input.advisorPaths.length > 0 ? judgeAdvisorEntry({ paths: input.advisorPaths, now: input.now }) : null;
  if (advisor?.kind === ADVISOR_ENTRY.ENTERED) {
    return { kind: CLIENT_ENTRY.ENTERED, role: advisor.role, entityScope: advisor.entityScope, openings: [] };
  }

  const monitor = input.monitorPaths.length > 0 ? judgeMonitorEntry({ paths: input.monitorPaths, now: input.now }) : null;
  if (monitor?.kind === MONITOR_ENTRY.ENTERED) {
    return {
      kind: CLIENT_ENTRY.ENTERED,
      role: ACTING_ROLE.MONITOR,
      reportScope: monitor.reportScope,
      openings: monitor.openings,
    };
  }

  if (advisor !== null) return { kind: CLIENT_ENTRY.REFUSED, refusal: new AdvisorAccessRefusedError(advisor) };
  if (monitor !== null) return { kind: CLIENT_ENTRY.REFUSED, refusal: new MonitoringAccessRefusedError(monitor) };
  throw new Error('judgeClientEntry needs at least one path');
}
