import { Module } from '@nestjs/common';
import { BOARD_WORKBOOK_WRITER } from '@api/modules/core/advisor/interfaces/board-workbook-writer.interface';
import { XlsxBoardWorkbookWriter } from './xlsx-board-workbook.writer';

/** The advisor board's workbook (task 118.4), imported by `core/advisor` on the request tier, where the export is written. */
@Module({
  providers: [{ provide: BOARD_WORKBOOK_WRITER, useClass: XlsxBoardWorkbookWriter }],
  exports: [BOARD_WORKBOOK_WRITER],
})
export class BoardWorkbookModule {}
