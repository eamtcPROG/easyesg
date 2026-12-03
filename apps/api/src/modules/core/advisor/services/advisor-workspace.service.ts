import { Injectable } from '@nestjs/common';
import { requestLocale } from '@api/infrastructure/persistence/request-context';
import type { BoardClient } from '../models/board.model';
import type { Roster } from '../models/roster.model';
import { ExportBoard } from '../use-cases/export-board.use-case';
import { ReadBoard } from '../use-cases/read-board.use-case';
import { ReadRoster } from '../use-cases/read-roster.use-case';

/**
 * The firm's workspace (task 118; FR-193, FR-200, FR-201): S-40's roster, S-42's board and its workbook — the Advisor
 * Administrator's alone. Resolves the reader's language for the workbook; everything else is the use cases'.
 */
@Injectable()
export class AdvisorWorkspaceService {
  constructor(
    private readonly readRoster: ReadRoster,
    private readonly readBoard: ReadBoard,
    private readonly exportBoard: ExportBoard,
  ) {}

  roster(): Promise<Roster> {
    return this.readRoster.execute();
  }

  board(input: { readonly clientOrganizationId?: string }): Promise<readonly BoardClient[]> {
    return this.readBoard.execute(input);
  }

  boardWorkbook(): Promise<Uint8Array> {
    return this.exportBoard.execute({ locale: requestLocale() });
  }
}
