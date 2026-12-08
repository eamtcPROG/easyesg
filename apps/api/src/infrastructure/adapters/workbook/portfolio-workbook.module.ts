import { Module } from '@nestjs/common';
import { PORTFOLIO_WORKBOOK_WRITER } from '@api/modules/core/monitor/interfaces/portfolio-workbook-writer.interface';
import { XlsxPortfolioWorkbookWriter } from './xlsx-portfolio-workbook.writer';

/** The monitoring workspace's two workbooks (task 250.3), imported by `core/monitor` on the request tier, where they are written. */
@Module({
  providers: [{ provide: PORTFOLIO_WORKBOOK_WRITER, useClass: XlsxPortfolioWorkbookWriter }],
  exports: [PORTFOLIO_WORKBOOK_WRITER],
})
export class PortfolioWorkbookModule {}
