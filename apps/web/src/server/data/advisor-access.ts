import 'server-only';
import type { ClientAccessEntry, ReportingEntity } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/** One of the organization's reporting entities a grant may name. */
export interface GrantableEntity {
  readonly id: string;
  readonly name: string;
}

/**
 * S-16's *Advisor access* (task 119.2; FR-198): every firm that asked the organization for access or holds it — waiting,
 * granted, declined — in the api's order, each with the firm's side read inside the firm's own query. An Organization
 * Administrator's read, which the api refuses anyone else. `null` where it could not be read, which is the region's
 * partial state alone: the people above it do not depend on it.
 */
export const readClientAccess = async (): Promise<readonly ClientAccessEntry[] | null> => {
  const outcome = await api.getList<ClientAccessEntry>('/advisor-access');
  return outcome.status === API_OUTCOME.Ok ? outcome.value.items : null;
};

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
