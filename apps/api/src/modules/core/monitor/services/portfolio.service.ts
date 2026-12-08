import { Inject, Injectable } from '@nestjs/common';
import { requestContext, requestLocale } from '@api/infrastructure/persistence/request-context';
import { isMembershipRole } from '@api/modules/identity/membership/models/membership.model';
import {
  PORTFOLIO_WORKBOOK_WRITER,
  type PortfolioWorkbookWriter,
} from '../interfaces/portfolio-workbook-writer.interface';
import type { CombinedFigures, ProgressBoard } from '../models/portfolio.model';
import type { SharedReportState } from '../models/shared-copy.model';
import type { MonitorActor } from '../use-cases/officer-reach';
import { ReadCombinedFigures } from '../use-cases/read-combined-figures.use-case';
import { ReadProgressBoard } from '../use-cases/read-progress-board.use-case';

/** What S-48 asks, as the wire carries it: each part optional (§12.5.6's task-250 row (3), (4)). */
export interface FiguresQuery {
  readonly year?: number;
  readonly columns?: readonly string[];
  readonly from?: SharedReportState;
  readonly q?: string;
}

const actor = (): MonitorActor => {
  const context = requestContext();
  if (context?.actorId === undefined || !isMembershipRole(context.role)) {
    throw new Error('The monitoring workspace reached its service without a resolved member.');
  }
  return { accountId: context.actorId, role: context.role };
};

/**
 * The monitoring workspace (task 250; FR-223, FR-224, FR-227): S-47's board and S-48's table, and each as a workbook
 * written in the request (§12.5.6's task-250 row (9)). Who reads — whose limit bounds an officer — and the reader's
 * language are resolved here; **a workbook is the screen's own read**, so it can hold nothing the screen would not.
 */
@Injectable()
export class PortfolioService {
  constructor(
    private readonly readBoard: ReadProgressBoard,
    private readonly readFigures: ReadCombinedFigures,
    @Inject(PORTFOLIO_WORKBOOK_WRITER) private readonly workbooks: PortfolioWorkbookWriter,
  ) {}

  board(): Promise<ProgressBoard> {
    return this.readBoard.execute(actor());
  }

  figures(query: FiguresQuery): Promise<CombinedFigures> {
    return this.readFigures.execute({ ...actor(), ...query, locale: requestLocale() });
  }

  async boardWorkbook(): Promise<Uint8Array> {
    return this.workbooks.writeBoard({ board: await this.board(), locale: requestLocale() });
  }

  async figuresWorkbook(query: FiguresQuery): Promise<Uint8Array> {
    return this.workbooks.writeFigures({ figures: await this.figures(query), locale: requestLocale() });
  }
}
