import type { Clock } from '@api/contracts/clock.port';
import { supportAccessRequestOf } from '../domain/support-access-request';
import type { OrganizationSupportAccessStore } from '../interfaces/organization-support-access-store.interface';
import type { OrganizationSupportAccessPage } from '../models/support-access-request.model';

export interface ListOrganizationSupportAccessQuery {
  readonly take: number;
  readonly skip: number;
}

/**
 * S-16's *Support access* (task 238; FR-79 behaviour 6 as amended; `architecture.md` §12.5.6's task-238 row (2)): every
 * request and grant the organization has, an operator's and those given with a request, each with its state folded at
 * one instant and **every read made under it** — the operator and what was opened — which the organization's select
 * policy shows it since this task. An acquisition stays the platform's: the policy never shows one.
 */
export class ListOrganizationSupportAccess {
  constructor(
    private readonly store: OrganizationSupportAccessStore,
    private readonly now: Clock,
  ) {}

  async execute(query: ListOrganizationSupportAccessQuery): Promise<OrganizationSupportAccessPage> {
    const rows = await this.store.page(query);
    const now = this.now();
    return {
      entries: rows.requests.map((request) => ({
        ...supportAccessRequestOf({ request, decisions: rows.decisions, now }),
        accesses: rows.accesses.filter((access) => access.requestId === request.id),
      })),
      total: rows.total,
    };
  }
}
