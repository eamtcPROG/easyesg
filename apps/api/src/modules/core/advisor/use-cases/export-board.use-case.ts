import type { Locale } from '@easyesg/i18n';
import type { BoardWorkbookWriter } from '../interfaces/board-workbook-writer.interface';
import type { ReadBoard } from './read-board.use-case';

export interface ExportBoardCommand {
  /** The reader's language — the headers' and the validation states' words. */
  readonly locale: Locale;
}

/**
 * The board's export (task 118.4; FR-201; §12.5.6's task-118 row (3), (4)): the board read whole — a client whose read
 * fails fails the export, since a workbook cannot say a client is missing — and written as a workbook of the board's own
 * columns. Synchronous: the read is the board's, and nothing is stored.
 */
export class ExportBoard {
  constructor(
    private readonly board: ReadBoard,
    private readonly writer: BoardWorkbookWriter,
  ) {}

  async execute(command: ExportBoardCommand): Promise<Uint8Array> {
    const clients = await this.board.execute({ whole: true });
    return this.writer.write({ clients, locale: command.locale });
  }
}
