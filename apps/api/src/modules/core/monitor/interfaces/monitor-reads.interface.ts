import type { MonitorSide } from '../models/monitoring-access.model';

/**
 * What a client reads of a monitoring organization, **inside the monitor's own scoped query** (task 246.1;
 * §12.5.6's task-246 row (3), mirroring the task-119 row (1)) — called only within `FIRM_WORK.inFirm`, on its
 * transaction, so row security answers for the monitor alone and no statement names it.
 */
export interface MonitorReads {
  /**
   * The monitor's name, who asked, and — where `withOpeners` — the officers able to open the client's report today: the
   * monitor's active Organization Administrators, bound by no limit, and its active members with no limit or a limit
   * naming the client (task-245 row (8)), A to Z.
   */
  monitorSide(input: {
    readonly clientOrganizationId: string;
    readonly requestedBy: string | null;
    readonly withOpeners: boolean;
  }): Promise<MonitorSide>;
}

export const MONITOR_READS = Symbol('MONITOR_READS');
