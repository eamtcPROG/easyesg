import type { MonitorClientInvited } from '../constants/monitor.constants';

/**
 * The invitation to register, written on the request's own transaction for the worker to mail (§12.5.6's task-245 row
 * (11)) — so an invitation exists exactly when the waiting request it invites to does.
 */
export interface MonitorInvitations {
  invite(invitation: MonitorClientInvited): Promise<void>;
}

export const MONITOR_INVITATIONS = Symbol('MONITOR_INVITATIONS');
