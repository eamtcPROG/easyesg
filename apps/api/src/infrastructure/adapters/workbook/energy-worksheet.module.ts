import { Module } from '@nestjs/common';
import { ENERGY_WORKSHEET_WRITER } from '@api/modules/platform/content/interfaces/energy-worksheet-writer.interface';
import { XlsxEnergyWorksheetWriter } from './xlsx-energy-worksheet.writer';

/** S-32's energy worksheet (task 266), imported by `platform/content` on the worker, where a factor-set change writes it. */
@Module({
  providers: [{ provide: ENERGY_WORKSHEET_WRITER, useClass: XlsxEnergyWorksheetWriter }],
  exports: [ENERGY_WORKSHEET_WRITER],
})
export class EnergyWorksheetModule {}
