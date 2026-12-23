import { Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import {
  CELL_STYLE,
  CELL_VALUE_KIND,
  FORMATTED_CONTENT_KIND,
  type CellStyle,
  type FormattedCell,
  type FormattedContent,
  type FormattedRow,
  formatCell,
  writeFormattedWorkbook,
} from '@easyesg/xlsx-patch';
import type { LatestFactorSet, LatestFactorSource } from '@api/contracts/latest-factor-set.port';
import type {
  EnergyWorksheetWriter,
  WrittenWorksheet,
} from '@api/modules/platform/content/interfaces/energy-worksheet-writer.interface';
import { worksheetWords } from './energy-worksheet-words';

/** Who the file says wrote it — the product, as every file the platform writes names it. */
const CREATOR = 'easyESG';

/** The figures sheet's first line's row, under the title, the guide, the set's line, a gap and the headings. */
const FIRST = 6;
const SOURCE = 1;
const UNIT = 2;
/** January's column, C; December's is N. */
const MONTH = 3;
const TOTAL = MONTH + 12;
const ENERGY = TOTAL + 1;
const EMISSIONS = TOTAL + 2;
/** The factors sheet's first line's row, under its headings. */
const FACTOR_FIRST = 2;

/** One line of the worksheet: a source in one of its units. */
interface Line {
  readonly source: LatestFactorSource;
  readonly unit: string;
  readonly megawattHours: string;
}

const text = (value: string): FormattedContent => ({ kind: CELL_VALUE_KIND.TEXT, value });
const number = (value: string): FormattedContent => ({ kind: CELL_VALUE_KIND.NUMBER, value });
const formula = (expression: string): FormattedContent => ({ kind: FORMATTED_CONTENT_KIND.FORMULA, expression });
const blank: FormattedContent = { kind: FORMATTED_CONTENT_KIND.BLANK };
const cell = (column: number, content: FormattedContent, style?: CellStyle): FormattedCell => ({ column, content, style });
/** A sheet's name as a formula quotes it: in single quotes, a quote inside doubled. */
const quoted = (name: string): string => `'${name.replaceAll("'", "''")}'`;

/**
 * `ENERGY_WORKSHEET_WRITER` over `@easyesg/xlsx-patch`'s formatted writer (task 266; `architecture.md` §12.5.6's
 * task-266 row (2), (e)) — the layout `tools/write-help-downloads.mjs` wrote until the worksheet left the seed, now
 * written from the set the store holds.
 *
 * **Two sheets.** The figures: a line per source and unit, in the order the set publishes them, twelve months to fill,
 * then the year's total, its MWh and its tonnes, each a formula over the line's own cells and its factors' row — and
 * beneath, the tonnes per scope and the MWh in all. The factors: each line's MWh per unit, its tonnes per MWh, its scope
 * and where the factor comes from, as the set publishes them. **Every figure the file shows is the file's own
 * arithmetic**, cached as zero until the reader enters a quantity, so it computes with exactly the factors it prints.
 *
 * The scopes' totals follow the order the set first names each scope in, so a scope the set does not use is not totalled
 * over nothing.
 */
@Injectable()
export class XlsxEnergyWorksheetWriter implements EnergyWorksheetWriter {
  write(input: { readonly set: LatestFactorSet; readonly locale: Locale }): WrittenWorksheet {
    const words = worksheetWords(input.locale);
    const { set } = input;
    const lines: Line[] = set.sources.flatMap((source) =>
      source.units.map((unit) => ({ source, unit: unit.code, megawattHours: unit.megawattHours })),
    );
    const factors = quoted(words.factorsSheet);
    const last = FIRST + lines.length - 1;

    const figureRows: FormattedRow[] = lines.map((line, index) => {
      const row = FIRST + index;
      const factorRow = FACTOR_FIRST + index;
      return {
        row,
        cells: [
          cell(SOURCE, text(words.sourceName(line.source.key))),
          cell(UNIT, text(words.unitName(line.unit))),
          ...Array.from({ length: 12 }, (_, month) => cell(MONTH + month, blank, CELL_STYLE.INPUT)),
          cell(TOTAL, formula(`SUM(${formatCell({ column: MONTH, row })}:${formatCell({ column: MONTH + 11, row })})`), CELL_STYLE.FIGURE),
          cell(ENERGY, formula(`${formatCell({ column: TOTAL, row })}*${factors}!${formatCell({ column: 3, row: factorRow })}`), CELL_STYLE.FIGURE),
          cell(EMISSIONS, formula(`${formatCell({ column: ENERGY, row })}*${factors}!${formatCell({ column: 4, row: factorRow })}`), CELL_STYLE.FIGURE),
        ],
      };
    });

    const scopes = [...new Set(set.sources.map((source) => source.ghgScope))];
    const totalsAt = last + 2;
    const scopeTotals: FormattedRow[] = scopes.map((scope, index) => {
      const emissions = lines.flatMap((line, offset) => (line.source.ghgScope === scope ? [formatCell({ column: EMISSIONS, row: FIRST + offset })] : []));
      return {
        row: totalsAt + index,
        cells: [
          cell(SOURCE, text(`${words.scopeName(scope)} — ${words.emissions}`), CELL_STYLE.TOTAL_LABEL),
          cell(EMISSIONS, formula(`SUM(${emissions.join(',')})`), CELL_STYLE.TOTAL),
        ],
      };
    });
    const energyTotal: FormattedRow = {
      row: totalsAt + scopes.length,
      cells: [
        cell(SOURCE, text(words.totalEnergy), CELL_STYLE.TOTAL_LABEL),
        cell(ENERGY, formula(`SUM(${formatCell({ column: ENERGY, row: FIRST })}:${formatCell({ column: ENERGY, row: last })})`), CELL_STYLE.TOTAL),
      ],
    };

    const headings = [words.source, words.unit, ...words.months, words.total, words.energy, words.emissions];
    const bytes = writeFormattedWorkbook({
      properties: { title: words.title, language: input.locale, creator: CREATOR },
      sheets: [
        {
          name: words.figuresSheet,
          columnWidths: [44, 10, ...Array<number>(12).fill(9), 12, 14, 16],
          frozen: { columns: UNIT, rows: FIRST - 1 },
          merges: [2, 3].map((row) => ({ start: { column: SOURCE, row }, end: { column: EMISSIONS, row } })),
          rows: [
            { row: 1, height: 22, cells: [cell(SOURCE, text(words.title), CELL_STYLE.TITLE)] },
            { row: 2, height: 46, cells: [cell(SOURCE, text(words.guide), CELL_STYLE.GUIDE)] },
            { row: 3, cells: [cell(SOURCE, text(words.factorSet(set.label)), CELL_STYLE.GUIDE)] },
            {
              row: FIRST - 1,
              height: 30,
              cells: headings.map((heading, index) => cell(SOURCE + index, text(heading), CELL_STYLE.HEADING)),
            },
            ...figureRows,
            ...scopeTotals,
            energyTotal,
          ],
        },
        {
          name: words.factorsSheet,
          columnWidths: [44, 10, 16, 16, 34, 120],
          frozen: { columns: 0, rows: 1 },
          rows: [
            {
              row: 1,
              height: 30,
              cells: [words.source, words.unit, words.perUnit, words.perMwh, words.scope, words.reference].map(
                (heading, index) => cell(1 + index, text(heading), CELL_STYLE.HEADING),
              ),
            },
            ...lines.map((line, index) => ({
              row: FACTOR_FIRST + index,
              cells: [
                cell(1, text(words.sourceName(line.source.key))),
                cell(2, text(words.unitName(line.unit))),
                cell(3, number(line.megawattHours), CELL_STYLE.FACTOR),
                cell(4, number(line.source.emissionFactor), CELL_STYLE.FACTOR),
                cell(5, text(words.scopeName(line.source.ghgScope))),
                cell(6, text(line.source.reference)),
              ],
            })),
          ],
        },
      ],
    });
    return { title: words.title, bytes };
  }
}
