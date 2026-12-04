import { describe, expect, it } from 'vitest';
import { PATCH_REFUSAL } from './patch-refusal.js';
import { refusalOf } from './testing/refusal-of.js';
import { CELL_VALUE_KIND } from './workbook/cell-value.js';
import { writeWorkbook } from './write-workbook.js';
import { entryContent } from './zip/entry-content.js';
import { readZip } from './zip/read-zip.js';

const text = (value: string) => ({ kind: CELL_VALUE_KIND.TEXT, value }) as const;
const number = (value: string) => ({ kind: CELL_VALUE_KIND.NUMBER, value }) as const;

const partsOf = (bytes: Uint8Array): Map<string, string> =>
  new Map(readZip(bytes).entries.map((entry) => [entry.name, new TextDecoder().decode(entryContent(entry))]));

describe('writeWorkbook', () => {
  const rows = [
    [text('Client'), text('Days remaining')],
    [text('Brutăria & Fiii <SRL>'), number('-3')],
  ];

  it('writes the five parts of a one-sheet workbook and nothing else', () => {
    const parts = partsOf(writeWorkbook({ sheetName: 'Board', rows }));

    expect([...parts.keys()]).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/worksheets/sheet1.xml',
    ]);
    expect(parts.get('xl/workbook.xml')).toContain('<sheet name="Board" sheetId="1" r:id="rId1"/>');
  });

  it('writes each row from column A, text as an inline string escaped for XML and a number as a value', () => {
    const sheet = partsOf(writeWorkbook({ sheetName: 'Board', rows })).get('xl/worksheets/sheet1.xml') ?? '';

    expect(sheet).toContain(
      '<row r="1"><c r="A1" t="inlineStr"><is><t xml:space="preserve">Client</t></is></c>' +
        '<c r="B1" t="inlineStr"><is><t xml:space="preserve">Days remaining</t></is></c></row>',
    );
    expect(sheet).toContain(
      '<row r="2"><c r="A2" t="inlineStr"><is><t xml:space="preserve">Brutăria &amp; Fiii &lt;SRL&gt;</t></is></c>' +
        '<c r="B2"><v>-3</v></c></row>',
    );
  });

  it('writes the same rows as the same bytes', () => {
    expect(Buffer.from(writeWorkbook({ sheetName: 'Board', rows }))).toEqual(
      Buffer.from(writeWorkbook({ sheetName: 'Board', rows })),
    );
  });

  it('writes a workbook with only a header row', () => {
    const sheet = partsOf(writeWorkbook({ sheetName: 'Board', rows: [rows[0]] })).get('xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<row r="1">');
    expect(sheet?.match(/<row /gu)).toHaveLength(1);
  });

  it.each(['', 'A'.repeat(32), 'Q1/Q2', 'Board?', '[Board]'])('refuses the sheet name %j', (sheetName) => {
    expect(refusalOf(() => writeWorkbook({ sheetName, rows }))).toBe(PATCH_REFUSAL.MALFORMED_SHEET_NAME);
  });

  it('refuses a number Excel would alter, as a patch does', () => {
    expect(refusalOf(() => writeWorkbook({ sheetName: 'Board', rows: [[number('1234567890.1234567')]] }))).toBe(
      PATCH_REFUSAL.MALFORMED_NUMBER,
    );
  });
});
