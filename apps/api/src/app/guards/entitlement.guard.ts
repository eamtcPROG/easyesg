import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  ENTITLEMENT_DECISION_KIND,
  ENTITLEMENT_PORT,
  type EntitlementPort,
} from '@api/contracts/entitlement.port';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import { REQUIRED_ENTITLEMENT, type RequiredEntitlement } from '../constants/entitlement.constants';
import { refusalOf } from './entitlement-refusal';

/**
 * §6.2's entitlement step (FR-99, FR-100; task 54.2): the organization the request is bound to, asked about the one
 * key its route declares, through `ENTITLEMENT_PORT` — so the gated capability holds no plan, price or quota.
 *
 * **Applied by `@RequiresEntitlement`, never registered globally.** A route with no key is no question for it, and a
 * method-level guard runs after the class's role gate and after `TenantTransactionGuard`, which binds the
 * organization this reads (§12.5.6's task-54.2 row (5)).
 *
 * **One unit is asked for** (`requested: 1`): every seam creates one thing — a report, an entity, an export — and a
 * ceiling key's implementation counts what is already held. The seats, whose count is the core's, are asked from
 * their use cases with `held` instead.
 *
 * **No bound organization is a wiring defect, not a request**: the role gate before this has refused a member of
 * nothing, so reaching here without one means a route took this decorator without that gate. It throws rather than
 * asking about `undefined`, which an implementation would answer about no one.
 */
@Injectable()
export class EntitlementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ENTITLEMENT_PORT) private readonly entitlement: EntitlementPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<RequiredEntitlement | undefined>(REQUIRED_ENTITLEMENT, context.getHandler());
    if (required === undefined) return true;

    const key = keyFor(required, context.switchToHttp().getRequest<Request>());
    if (key === undefined) return true;

    const ctx = requestContext();
    if (!ctx?.organizationId) {
      throw new Error(`An entitlement check on ${key} reached no bound organization; the route needs a role gate`);
    }

    const decision = await this.entitlement.check({ organizationId: ctx.organizationId, key, requested: 1 });
    const refusal = refusalOf(decision);
    if (refusal) throw refusal;

    if (decision.kind === ENTITLEMENT_DECISION_KIND.ALLOW_WITH_WARNING && decision.reasonKey !== undefined) {
      const params: Record<string, number> = {};
      if (decision.limit !== undefined) params.limit = decision.limit;
      if (decision.used !== undefined) params.used = decision.used;
      ctx.entitlementWarnings = [...(ctx.entitlementWarnings ?? []), { key: decision.reasonKey, params }];
    }
    return true;
  }
}

/** The key a route declares, or none where its body field holds a value the map does not — validation's to refuse. */
function keyFor(required: RequiredEntitlement, request: Request): string | undefined {
  if (typeof required === 'string') return required;
  const body = (request.body ?? {}) as Record<string, unknown>;
  const chosen = body[required.byBody];
  return typeof chosen === 'string' && Object.hasOwn(required.keys, chosen) ? required.keys[chosen] : undefined;
}
