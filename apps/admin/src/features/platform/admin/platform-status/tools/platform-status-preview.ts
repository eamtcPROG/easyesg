import type { PlatformState } from '@easyesg/contracts';
import { instantOf, minutesOf, type PlatformStatusFields } from './platform-status-fields';

/**
 * What S-32's *Platform status* card would say were A-24's fields published now (task 294; `design_spec.md` §5.2 A-24)
 * — pure, so what the preview leaves out while the form is half filled is a unit spec.
 *
 * **In Romanian**, the language every other falls back to (`architecture.md` §12.5.6's task-233 row (3)).
 */
export const MAINTENANCE_PHASE = { PLANNED: 'planned', UNDER_WAY: 'ongoing' } as const;

export type MaintenancePhase = (typeof MAINTENANCE_PHASE)[keyof typeof MAINTENANCE_PHASE];

export interface PlatformStatusPreview {
  /** `null` where none is chosen, which draws no card at all. */
  readonly state: PlatformState | null;
  readonly message: string | null;
  readonly maintenance: {
    readonly phase: MaintenancePhase;
    readonly startsAt: Date;
    readonly endsAt: Date;
  } | null;
}

/** A day as a date field holds it once whole. */
const DAY = /^\d{4}-\d{2}-\d{2}$/u;

const typedInstant = ({ day, time }: { readonly day: string; readonly time: string }): Date | null =>
  DAY.test(day) && minutesOf(time) !== null ? new Date(instantOf({ day, time })) : null;

/** The window once its four parts say one a reader would be shown: it ends after it starts, and has not ended. */
const maintenanceOf = ({
  fields,
  now,
}: {
  readonly fields: PlatformStatusFields;
  readonly now: Date;
}): PlatformStatusPreview['maintenance'] => {
  if (!fields.announce) return null;
  const startsAt = typedInstant({ day: fields.startDay, time: fields.startTime });
  const endsAt = typedInstant({ day: fields.endDay, time: fields.endTime });
  if (startsAt === null || endsAt === null || endsAt <= startsAt || endsAt <= now) return null;
  return { phase: startsAt <= now ? MAINTENANCE_PHASE.UNDER_WAY : MAINTENANCE_PHASE.PLANNED, startsAt, endsAt };
};

export const platformStatusPreviewOf = ({
  fields,
  now,
}: {
  readonly fields: PlatformStatusFields;
  readonly now: Date;
}): PlatformStatusPreview => ({
  state: fields.state,
  message: fields.ro.trim() || null,
  maintenance: maintenanceOf({ fields, now }),
});
