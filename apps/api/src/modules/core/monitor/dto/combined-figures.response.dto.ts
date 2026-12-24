import { ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { DISCLOSURE_KIND, type DisclosureKind } from '@easyesg/vsme';
import { columnKey } from '../domain/figure-column';
import type {
  Amount,
  CombinedFigures,
  FigureRow,
  FigureTotal,
  OfferedColumn,
  RowFigure,
} from '../models/portfolio.model';
import { SHARED_REPORT_STATE, type SharedReportState } from '../models/shared-copy.model';

const DECIMAL = 'A decimal, as a string — never a float, these are summed.';
const PLACES = 'How many decimals a surface rounds it to, half-up, or null for every digit. A share’s count decimals of the percent.';

/** A column as offered and shown (§12.5.6's task-250 row (4), (7)): its key as the address spells it, and its words. */
export class FigureColumnDto {
  @ApiProperty({ description: 'The column as `columns` spells it: the element, or the element and its member joined by `~`.' })
  key: string;

  @ApiProperty({ description: 'The figure’s name in the reader’s language.' })
  label: string;

  @ApiProperty({ type: String, nullable: true, description: 'The member’s name, or null for the figure as a whole.' })
  memberLabel: string | null;

  @ApiProperty({ description: 'Whether the column’s figures add up across clients; a percentage, an average or a ratio does not.' })
  additive: boolean;

  @ApiProperty({ enum: Object.values(DISCLOSURE_KIND), description: 'The figure’s kind: a `percent` is a fraction, shown as a percentage.' })
  kind: DisclosureKind;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'tCO2e',
    description: 'The unit the standard states for the figure, or null where it admits several or none — the column’s own while no row holds a figure.',
  })
  unit: string | null;

  constructor(column: OfferedColumn) {
    this.key = columnKey(column);
    this.label = column.label;
    this.memberLabel = column.memberLabel;
    this.additive = column.additive;
    this.kind = column.kind;
    this.unit = column.unitCodes.length === 1 ? column.unitCodes[0] : null;
  }
}

export class AmountDto {
  @ApiProperty({ example: '12.75', description: DECIMAL })
  value: string;

  @ApiProperty({ type: String, nullable: true, example: 'tCO2e', description: 'The unit or currency code, or null where the figure has none.' })
  unit: string | null;

  constructor(amount: Amount) {
    this.value = amount.value;
    this.unit = amount.unit;
  }
}

/** A client's figure at a column, in the column's unit where the conversion is exact (row (6)). */
export class RowFigureDto extends AmountDto {
  @ApiProperty({ type: 'integer', nullable: true, example: 2, description: PLACES })
  places: number | null;

  @ApiProperty({ type: AmountDto, nullable: true, description: 'What the client reported, where it was converted; otherwise null.' })
  reported: AmountDto | null;

  constructor(figure: RowFigure) {
    super(figure);
    this.places = figure.places;
    this.reported = figure.reported === null ? null : new AmountDto(figure.reported);
  }
}

/** One row: a client's named report of the year, and its figure per column. */
export class FigureRowDto {
  @ApiProperty({ format: 'uuid' })
  requestId: string;

  @ApiProperty({ format: 'uuid' })
  relationshipId: string;

  @ApiProperty({ format: 'uuid' })
  clientOrganizationId: string;

  @ApiProperty()
  clientName: string;

  @ApiProperty({ type: 'integer' })
  fiscalYear: number;

  @ApiProperty({ enum: Object.values(SHARED_REPORT_STATE), description: 'Whether the figures come from a draft or a filed report.' })
  figuresFrom: SharedReportState;

  @ApiProperty({
    type: 'array',
    items: { allOf: [{ $ref: getSchemaPath(RowFigureDto) }], nullable: true },
    description: 'Per column, in the order of `columns`: the figure, or null where the report holds none.',
  })
  figures: (RowFigureDto | null)[];

  constructor(row: FigureRow) {
    this.requestId = row.requestId;
    this.relationshipId = row.relationshipId;
    this.clientOrganizationId = row.clientOrganizationId;
    this.clientName = row.clientName;
    this.fiscalYear = row.fiscalYear;
    this.figuresFrom = row.figuresFrom;
    this.figures = row.figures.map((figure) => (figure === null ? null : new RowFigureDto(figure)));
  }
}

/** A column's total in one unit, with what it covers (FR-224 behaviour 3; row (8)). */
export class FigureTotalDto {
  @ApiProperty({ type: String, nullable: true })
  unit: string | null;

  @ApiProperty({ type: String, nullable: true, description: `${DECIMAL} Null for a column that does not add up.` })
  value: string | null;

  @ApiProperty({ type: 'integer', nullable: true, example: 2, description: `${PLACES} The sums are added up before rounding.` })
  places: number | null;

  @ApiProperty({ type: 'integer', description: 'How many rows hold the figure in this unit.' })
  rows: number;

  @ApiProperty({ type: 'integer', description: 'How many of those rows are drafts.' })
  draftRows: number;

  @ApiProperty({ type: String, nullable: true, description: 'How much of the sum comes from drafts; null beside no sum.' })
  fromDrafts: string | null;

  constructor(total: FigureTotal) {
    this.unit = total.unit;
    this.value = total.value;
    this.places = total.places;
    this.rows = total.rows;
    this.draftRows = total.draftRows;
    this.fromDrafts = total.fromDrafts;
  }
}

/** S-48's table (task 250.2; FR-224; UC-229): one year's rows, the columns shown and offered, and the totals. */
export class CombinedFiguresResponseDto {
  @ApiProperty({ type: [Number], description: 'The years a report is shared for, newest first.' })
  years: number[];

  @ApiProperty({ type: 'integer', nullable: true, description: 'The year shown; null where nothing is shared.' })
  year: number | null;

  @ApiProperty({ type: [FigureColumnDto], description: 'The columns shown, in order.' })
  columns: FigureColumnDto[];

  @ApiProperty({ type: [FigureColumnDto], description: 'Every column the reader may show, in the standard’s order.' })
  offered: FigureColumnDto[];

  @ApiProperty({ type: [FigureRowDto], description: 'The rows, by client name.' })
  rows: FigureRowDto[];

  @ApiProperty({
    type: 'array',
    items: { type: 'array', items: { $ref: getSchemaPath(FigureTotalDto) } },
    description: 'Per column, in the order of `columns`: one total per unit, the unit most rows hold first.',
  })
  totals: FigureTotalDto[][];

  constructor(figures: CombinedFigures) {
    this.years = [...figures.years];
    this.year = figures.year;
    this.columns = figures.columns.map((column) => new FigureColumnDto(column));
    this.offered = figures.offered.map((column) => new FigureColumnDto(column));
    this.rows = figures.rows.map((row) => new FigureRowDto(row));
    this.totals = figures.totals.map((totals) => totals.map((total) => new FigureTotalDto(total)));
  }
}
