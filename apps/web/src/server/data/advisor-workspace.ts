import 'server-only';
import { PROBLEM_TYPE, type AdvisorRoster, type BoardClient, type ProblemDocument } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * The advisory firm's two reads (task 118): S-40's roster and S-42's board. `reports.ts`'s split — this file knows the
 * routes and what their failures mean, and each screen's `tools/` knows what the data means.
 *
 * **Both are the Administrator's alone** (182/144), so a staff member's read is refused 403 `insufficient-role`, and an
 * organization that is no firm is refused the same way — `TENANT_READ.FORBIDDEN` for both, which each screen draws as
 * its permission state.
 */
export type RosterRead =
  | { readonly status: typeof TENANT_READ.READY; readonly roster: AdvisorRoster }
  | TenantReadRefusal;

export async function readRoster(): Promise<RosterRead> {
  const roster = await api.get<AdvisorRoster>('/advisor/roster');

  if (isPermissionRefusal(roster)) return { status: TENANT_READ.FORBIDDEN };
  if (roster.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };
  return { status: TENANT_READ.READY, roster: roster.value };
}

/**
 * S-42's read beyond the three arms: **the entitlement gate** (FR-202), where the firm's plan lacks the board's key — 403
 * `entitlement-not-granted`, whose three parts the api words. Unreachable while no plan can deny (task 54.2's null
 * implementation), and drawn as the api's refusal until the billing screens give it UX-50's block.
 */
export const BOARD_GATED = 'gated' as const;

export type BoardRead =
  | { readonly status: typeof TENANT_READ.READY; readonly clients: readonly BoardClient[] }
  | { readonly status: typeof BOARD_GATED; readonly problem: ProblemDocument }
  | TenantReadRefusal;

export async function readBoard(): Promise<BoardRead> {
  const board = await api.getList<BoardClient>('/advisor/board');

  if (board.status === API_OUTCOME.Problem && board.problem.type === PROBLEM_TYPE.EntitlementNotGranted) {
    return { status: BOARD_GATED, problem: board.problem };
  }
  if (isPermissionRefusal(board)) return { status: TENANT_READ.FORBIDDEN };
  if (board.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };
  return { status: TENANT_READ.READY, clients: board.value.items };
}
