import { describe, expect, it } from 'vitest';
import { PATCH_REFUSAL } from './patch-refusal.js';
import { refusalOf } from './testing/refusal-of.js';
import { CELL_STYLE } from './workbook/cell-style.js';
import { CELL_VALUE_KIND } from './workbook/cell-value.js';
import { FORMATTED_CONTENT_KIND } from './workbook/formatted-content.js';
import { type FormattedSheet, writeFormattedWorkbook } from './write-formatted-workbook.js';
import { entryContent } from './zip/entry-content.js';
import { readZip } from './zip/read-zip.js';

const text = (value: string) => ({ kind: CELL_VALUE_KIND.TEXT, value }) as const;
const number = (value: string) => ({ kind: CELL_VALUE_KIND.NUMBER, value }) as const;
const formula = (expression: string) => ({ kind: FORMATTED_CONTENT_KIND.FORMULA, expression }) as const;
const blank = { kind: FORMATTED_CONTENT_KIND.BLANK } as const;

const partsOf = (bytes: Uint8Array): Map<string, string> =>
  new Map(readZip(bytes).entries.map((entry) => [entry.name, new TextDecoder().decode(entryContent(entry))]));

const figures: FormattedSheet = {
  name: 'Figures',
  columnWidths: [40, 10, 12],
  frozen: { columns: 2, rows: 1 },
  merges: [{ start: { column: 1, row: 3 }, end: { column: 3, row: 3 } }],
  rows: [
    { row: 3, cells: [{ column: 1, content: text('Gas & <oil>'), style: CELL_STYLE.GUIDE }] },
    {
      row: 1,
      height: 30,
      cells: [
        { column: 3, content: formula("C2*'Factors & units'!B2"), style: CELL_STYLE.TOTAL },
        { column: 1, content: text('Title'), style: CELL_STYLE.TITLE },
      ],
    },
    { row: 2, cells: [{ column: 2, content: blank, style: CELL_STYLE.INPUT }, { column: 3, content: number('0.0095773') }] },
  ],
};
const factors: FormattedSheet = { name: 'Factors & units', columnWidths: [], rows: [] };
const command = { sheets: [figures, factors], properties: { title: 'Worksheet', language: 'ro', creator: 'easyESG' } };

describe('writeFormattedWorkbook', () => {
  it('writes the content types, the relationships, the core properties, the workbook, the styles and a part per sheet', () => {
    const parts = partsOf(writeFormattedWorkbook(command));

    expect([...parts.keys()]).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'docProps/core.xml',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
    ]);
    expect(parts.get('xl/workbook.xml')).toContain(
      '<sheets><sheet name="Figures" sheetId="1" r:id="rId1"/><sheet name="Factors &amp; units" sheetId="2" r:id="rId2"/></sheets>',
    );
    expect(parts.get('xl/workbook.xml')).toContain('fullCalcOnLoad="1"');
    expect(parts.get('xl/_rels/workbook.xml.rels')).toContain('Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"');
    expect(parts.get('docProps/core.xml')).toContain(
      '<dc:title>Worksheet</dc:title><dc:language>ro</dc:language><dc:creator>easyESG</dc:creator>',
    );
  });

  it('writes the rows in order, each cell with its style, a formula escaped for XML — an apostrophe needs none in text — with its result cached as zero', () => {
    const sheet = partsOf(writeFormattedWorkbook(command)).get('xl/worksheets/sheet1.xml') ?? '';

    expect(sheet).toContain(
      '<row r="1" ht="30" customHeight="1"><c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">Title</t></is></c>' +
        `<c r="C1" s="8"><f>C2*'Factors &amp; units'!B2</f><v>0</v></c></row>`,
    );
    expect(sheet).toContain('<row r="2"><c r="B2" s="3"></c><c r="C2" s="0"><v>0.0095773</v></c></row>');
    expect(sheet).toContain('<c r="A3" s="6" t="inlineStr"><is><t xml:space="preserve">Gas &amp; &lt;oil&gt;</t></is></c>');
    expect(sheet.indexOf('<row r="1"')).toBeLessThan(sheet.indexOf('<row r="3"'));
  });

  it('writes the frozen pane, the column widths and the merges where the schema places them', () => {
    const sheet = partsOf(writeFormattedWorkbook(command)).get('xl/worksheets/sheet1.xml') ?? '';

    expect(sheet).toContain('<pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/>');
    expect(sheet).toContain('<col min="1" max="1" width="40" customWidth="1"/>');
    expect(sheet).toMatch(/<\/sheetData><mergeCells count="1"><mergeCell ref="A3:C3"\/><\/mergeCells><\/worksheet>$/u);
    const empty = partsOf(writeFormattedWorkbook(command)).get('xl/worksheets/sheet2.xml') ?? '';
    expect(empty).not.toContain('<cols>');
    expect(empty).not.toContain('<pane');
    expect(empty).not.toContain('<mergeCells');
  });

  it('declares one cell format per style, in the order a cell names it by', () => {
    const styles = partsOf(writeFormattedWorkbook(command)).get('xl/styles.xml') ?? '';
    expect(styles).toContain(`<cellXfs count="${Object.keys(CELL_STYLE).length}">`);
    expect(styles.match(/<xf numFmtId="\d+" fontId/gu)).toHaveLength(Object.keys(CELL_STYLE).length + 1);
  });

  it('writes the same command as the same bytes', () => {
    expect(Buffer.from(writeFormattedWorkbook(command))).toEqual(Buffer.from(writeFormattedWorkbook(command)));
  });

  it.each(['', '=SUM(A1:A2)', 'A'.repeat(8_193)])('refuses the formula %j', (expression) => {
    const sheet = { ...factors, rows: [{ row: 1, cells: [{ column: 1, content: formula(expression) }] }] };
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [sheet] }))).toBe(PATCH_REFUSAL.MALFORMED_FORMULA);
  });

  it('refuses one cell, or one row, given twice', () => {
    const twiceCell = { ...factors, rows: [{ row: 1, cells: [{ column: 1, content: blank }, { column: 1, content: blank }] }] };
    const twiceRow = { ...factors, rows: [{ row: 1, cells: [] }, { row: 1, cells: [] }] };
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [twiceCell] }))).toBe(PATCH_REFUSAL.DUPLICATE_WRITE);
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [twiceRow] }))).toBe(PATCH_REFUSAL.DUPLICATE_WRITE);
  });

  it('refuses no sheet, a sheet name Excel refuses and a value Excel would alter', () => {
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [] }))).toBe(PATCH_REFUSAL.UNSUPPORTED_WORKBOOK);
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [{ ...factors, name: 'A/B' }] }))).toBe(
      PATCH_REFUSAL.MALFORMED_SHEET_NAME,
    );
    const altered = { ...factors, rows: [{ row: 1, cells: [{ column: 1, content: number('1.23456789012345678') }] }] };
    expect(refusalOf(() => writeFormattedWorkbook({ ...command, sheets: [altered] }))).toBe(PATCH_REFUSAL.MALFORMED_NUMBER);
  });
});
