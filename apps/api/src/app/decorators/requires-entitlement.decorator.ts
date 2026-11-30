import { SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { REQUIRED_ENTITLEMENT, type RequiredEntitlement } from '../constants/entitlement.constants';
import { EntitlementGuard } from '../guards/entitlement.guard';

/**
 * Declares the entitlement a route's action consumes (FR-100, AD-5; task 54.2): the route names a key and nothing
 * else about plans, and `EntitlementGuard` asks the port.
 *
 * **It applies the guard as well as the metadata**, `@RequiresRole`'s shape and for its reason — a route carrying the
 * key without the guard would look gated in review and be open. Applied at the **method**, after the class's role
 * gate, so a member refused by role is told about their role and never about the organization's plan.
 *
 * **A key is a string because keys are catalogue data** (182/68): each seam's module declares its own as a constant,
 * and `src/testing/entitlement-seams.ts` enumerates them, held equal to the decorated surface.
 *
 *     @RequiresEntitlement(REPORTS_ENTITLEMENT_KEY)
 *     @RequiresEntitlement({ byBody: 'format', keys: EXPORT_ENTITLEMENT_KEYS })
 */
export const RequiresEntitlement = (required: RequiredEntitlement) =>
  applyDecorators(SetMetadata(REQUIRED_ENTITLEMENT, required), UseGuards(EntitlementGuard));
