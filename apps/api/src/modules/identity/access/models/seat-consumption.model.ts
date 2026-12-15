/**
 * S-16's seat region, as the API answers it (task 142; UX-50, UX-52; since task 54.2 the plan's ceiling).
 *
 * **Two numbers, and the screen derives the rest.** How many remain, whether one left is a warning
 * and whether none left is the gate are presentation rules over these two facts; publishing them
 * would put a threshold UX-52 owns into the wire.
 */
export interface SeatConsumption {
  /**
   * The ceiling the organization's plan sets on `org.seats.max`, or **absent where it sets none** — the
   * null implementation's answer with billing off (§12.5.6's task-54.2 row (1)). Absent is *no ceiling*,
   * never *unreadable*: an in-process port has no unreadable state.
   */
  readonly allowance?: number;
  /** Active members plus every pending invitation, lapsed included — the rows S-16 lists. */
  readonly used: number;
}
