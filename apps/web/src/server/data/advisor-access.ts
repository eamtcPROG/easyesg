import 'server-only';
import type { ClientAccessEntry, ReportingEntity } from '@easyesg/contracts';
import { cache } from 'react';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/** One of the organization's reporting entities a grant may name. */
export interface GrantableEntity {
  readonly id: string;
  readonly name: string;
}

/** What the read of the firms answers. */
export type ClientAccessRead =
  | { readonly status: typeof TENANT_READ.READY; readonly entries: readonly ClientAccessEntry[] }
  | TenantReadRefusal;

/**
 * S-16's *Advisors* (tasks 119.2, 289; FR-198): every firm that asked the organization for access or holds it — waiting,
 * granted, declined — in the api's order, each with the firm's side read inside the firm's own query. An Organization
 * Administrator's read, which the api refuses anyone else: **the refusal is its own arm since task 289**, the view
 * having an address of its own that anyone may type.
 *
 * **`cache()`d for one render**: the tabs count what waits, the *People* notice names it and the view lists it.
 */
export const readClientAccess = cache(async (): Promise<ClientAccessRead> => {
  const outcome = await api.getList<ClientAccessEntry>('/advisor-access');
  if (isPermissionRefusal(outcome)) return { status: TENANT_READ.FORBIDDEN };
  return outcome.status === API_OUTCOME.Ok
    ? { status: TENANT_READ.READY, entries: outcome.value.items }
    : { status: TENANT_READ.UNREACHABLE };
});

/**
 * The organization's reporting entities, by name — what the review's and the change's pickers offer (task 119.1, 119.4).
 * `null` where they could not be read: the dialogues then say so rather than offer a grant of nothing as the only choice.
 */
export const readGrantableEntities = async (): Promise<readonly GrantableEntity[] | null> => {
  const outcome = await api.getList<ReportingEntity>('/entities');
  return outcome.status === API_OUTCOME.Ok
    ? outcome.value.items.map((entity) => ({ id: entity.id, name: entity.name }))
    : null;
};
