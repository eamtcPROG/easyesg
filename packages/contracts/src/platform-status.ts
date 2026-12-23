import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * What the platform is doing, consumer side (task 233; `architecture.md` §12.5.6's task-233 row (1)) — the mirror of
 * `apps/api`'s `PLATFORM_STATE`, which the api derives its contract enum from and may not import from here. **What it
 * adds over the generated union is the runtime value**: S-32 words and colours each state, and A-24 draws one choice per
 * member. Held to both generated enums at compile time, so a state the api gains and this file lacks fails `typecheck`.
 */
export const PLATFORM_STATE = {
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  OUTAGE: 'outage',
} as const;

export type PlatformState = (typeof PLATFORM_STATE)[keyof typeof PLATFORM_STATE];

const STATES: readonly string[] = Object.values(PLATFORM_STATE);

/** Whether an unvalidated value — a form's choice, say — is one of the three. Beside the vocabulary it narrows to. */
export const isPlatformState = (value: unknown): value is PlatformState =>
  typeof value === 'string' && STATES.includes(value);

/**
 * Whether a maintenance window not yet ended is still to come or under way. Here because both applications ask it: S-32
 * tells a reader, and A-24 shows the operator what S-32 would.
 */
export const MAINTENANCE_PHASE = { PLANNED: 'planned', UNDER_WAY: 'ongoing' } as const;

export type MaintenancePhase = (typeof MAINTENANCE_PHASE)[keyof typeof MAINTENANCE_PHASE];

export const maintenancePhaseOf = (input: { readonly startsAt: Date; readonly now: Date }): MaintenancePhase =>
  input.startsAt.getTime() <= input.now.getTime() ? MAINTENANCE_PHASE.UNDER_WAY : MAINTENANCE_PHASE.PLANNED;

export const PLATFORM_STATE_MIRRORS_WIRE: SameSet<
  PlatformState,
  components['schemas']['PlatformStatusResponseDto']['state']
> = true;

export const PLATFORM_STATE_MIRRORS_PUBLICATION: SameSet<
  PlatformState,
  components['schemas']['PublishPlatformStatusRequestDto']['state']
> = true;
