import type { Clock } from '@api/contracts/clock.port';
import type { ClientWork } from '@api/contracts/client-work.port';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { boardRow } from '../domain/board-row';
import { isEnterable } from '../domain/relationship-expiry';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { ClientReads } from '../interfaces/client-reads.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { BOARD_CLIENT_OUTCOME, type BoardClient } from '../models/board.model';
import { admitFirm } from './admit-firm';

export interface ReadBoardCommand {
  /** One client alone — S-42's *retry* of a client whose read failed. Absent: every client the firm may enter. */
  readonly clientOrganizationId?: string;
  /**
   * Whether a client's failed read fails the whole read — the export's choice (§12.5.6's task-118 row (4)), since a
   * workbook cannot say a client is missing. The board itself reports it per client instead (S-42's *partial* state).
   */
  readonly whole?: boolean;
}

/**
 * S-42's board (task 118.3; FR-200; UC-206; D-15; §12.5.6's task-118 row) — the Advisor Administrator's alone.
 *
 * **One scoped query per client, aggregated here**: each client the firm may enter today (`isEnterable`, the entry
 * check's own function) is read in a `CLIENT_WORK` unit bound to it and its grant's entities, so a row exists only for
 * an entity the grant covers. A client whose grant covers no entity is not entered — it is listed with no rows, which
 * S-42 notes (182/148). A closed, waiting or run-out relationship is not on the board at all.
 *
 * Nothing is recomputed: each row is `boardRow` over the period as the client's query read it.
 */
export class ReadBoard {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly relationships: AdvisorRelationshipStore,
    private readonly clientWork: ClientWork,
    private readonly clientReads: ClientReads,
    private readonly now: Clock,
  ) {}

  async execute(command: ReadBoardCommand = {}): Promise<readonly BoardClient[]> {
    await admitFirm(this.organizations);
    const now = this.now();
    const clients = (await this.relationships.listFirm()).filter(
      (relationship) =>
        isEnterable({ relationship, now }) &&
        (command.clientOrganizationId === undefined ||
          relationship.clientOrganizationId === command.clientOrganizationId),
    );

    const board: BoardClient[] = [];
    for (const relationship of clients) board.push(await this.clientOf({ relationship, now, whole: command.whole === true }));
    return board;
  }

  private async clientOf(input: {
    readonly relationship: AdvisorRelationship;
    readonly now: Date;
    readonly whole: boolean;
  }): Promise<BoardClient> {
    const { relationship, now } = input;
    const client = {
      relationshipId: relationship.id,
      clientOrganizationId: relationship.clientOrganizationId,
      clientName: relationship.clientName,
    };
    if (relationship.entityScope.length === 0) return { ...client, outcome: BOARD_CLIENT_OUTCOME.READ, rows: [] };

    try {
      const periods = await this.clientWork.inClient(
        { organizationId: relationship.clientOrganizationId, entityScope: relationship.entityScope },
        () => this.clientReads.openPeriods(),
      );
      return { ...client, outcome: BOARD_CLIENT_OUTCOME.READ, rows: periods.map((period) => boardRow({ period, now })) };
    } catch (error) {
      if (input.whole) throw error;
      return { ...client, outcome: BOARD_CLIENT_OUTCOME.UNAVAILABLE, rows: [] };
    }
  }
}
