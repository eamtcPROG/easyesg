import type { EntitlementPort } from '@api/contracts/entitlement.port';
import { SEAT_ENTITLEMENT_KEY } from '../constants/seat.constants';
import type { AccessStore } from '../interfaces/access-store.interface';
import type { SeatConsumption } from '../models/seat-consumption.model';

export interface ReadSeatConsumptionCommand {
  /**
   * The bound organization, for the entitlement's query only — never a store argument. The count is
   * scoped by RLS like every other statement here.
   */
  readonly organizationId: string;
}

/**
 * S-16's seat region: the plan's ceiling and what holds it (task 142, since task 54.2 through
 * `ENTITLEMENT_PORT`; UC-59's *"seat consumption against the plan's entitlement"*, UX-50).
 *
 * **The port is asked with the count**, as the gates ask it (`held`), so the ceiling S-16 draws is the
 * one an invitation would meet. A decision with no `limit` is a plan setting no ceiling, and the
 * region shows the count alone.
 *
 * The count comes from the same query the gates use (`seat.queries.ts`), so what S-16 shows and what
 * refuses an invitation are one statement rather than two that agree today.
 */
export class ReadSeatConsumption {
  constructor(
    private readonly store: AccessStore,
    private readonly entitlement: EntitlementPort,
  ) {}

  async execute(command: ReadSeatConsumptionCommand): Promise<SeatConsumption> {
    const used = await this.store.countSeatsHeld();
    const { limit } = await this.entitlement.check({
      organizationId: command.organizationId,
      key: SEAT_ENTITLEMENT_KEY,
      held: used,
    });
    return limit === undefined ? { used } : { allowance: limit, used };
  }
}
