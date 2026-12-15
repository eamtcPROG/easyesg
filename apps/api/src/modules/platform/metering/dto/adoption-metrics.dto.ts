import { ApiProperty } from '@nestjs/swagger';
import type { Confidence, ExportsByFormat, FunnelRow, MetricFigure } from '../models/adoption-metrics.model';
import type { WordedAdoptionMetrics, WordedOption } from '../models/worded-adoption-metrics.model';

/**
 * A-06's read on the wire (tasks 69.1 … 69.4; UC-83; FR-83). **Every figure carries its confidence**: how many
 * organizations it rests on, and whether that is below its metric's threshold — or no threshold is set (182/55). The
 * marking is a required presentation (A-06), so it travels with the figure rather than being derived by a client.
 */
abstract class ConfidenceDto {
  @ApiProperty({ description: 'How many organizations the figure rests on.' })
  readonly contributing: number;

  @ApiProperty({ description: 'Below its metric’s threshold, or its metric has none set: not to be presented as reliable.' })
  readonly lowConfidence: boolean;

  protected constructor(confidence: Confidence) {
    this.contributing = confidence.contributing;
    this.lowConfidence = confidence.lowConfidence;
  }
}

export class MetricFigureResponseDto extends ConfidenceDto {
  @ApiProperty({ type: Number, nullable: true, description: 'The figure; `null` where nothing in the period gives it one.' })
  readonly value: number | null;

  constructor(figure: MetricFigure) {
    super(figure);
    this.value = figure.value;
  }
}

export class ExportsByFormatResponseDto extends ConfidenceDto {
  @ApiProperty({ description: 'Successful PDF exports in the period.' })
  readonly pdf: number;

  @ApiProperty({ description: 'Successful Excel exports in the period.' })
  readonly xlsx: number;

  constructor(figure: ExportsByFormat) {
    super(figure);
    this.pdf = figure.pdf;
    this.xlsx = figure.xlsx;
  }
}

export class FunnelRowResponseDto extends ConfidenceDto {
  @ApiProperty({ example: 'B3', description: 'A Basic module, `B1` … `B11`, or `review` — ready to file, then the first export.' })
  readonly step: string;

  @ApiProperty({ description: 'Reports whose first answer in the module — or, for review, first readiness — fell in the period.' })
  readonly reached: number;

  @ApiProperty({ description: 'Of those, the reports completed by the period’s end.' })
  readonly completed: number;

  @ApiProperty({ description: 'Of those, the reports not completed: reached less completed.' })
  readonly stalled: number;

  @ApiProperty({ type: Number, nullable: true, description: 'Median from reached to completed, in milliseconds; `null` where none completed.' })
  readonly medianMs: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Support requests naming the module in the period; `null` for review.' })
  readonly supportTickets: number | null;

  constructor(row: FunnelRow) {
    super(row);
    this.step = row.step;
    this.reached = row.reached;
    this.completed = row.completed;
    this.stalled = row.stalled;
    this.medianMs = row.medianMs;
    this.supportTickets = row.supportTickets;
  }
}

export class RuleFiringResponseDto extends ConfidenceDto {
  @ApiProperty({ description: 'The rule, named by the field it sits on and the kind of check, in the reader’s language.' })
  readonly name: string;

  @ApiProperty({ description: 'Its findings in checks a person asked for in the period.' })
  readonly firings: number;

  constructor(firing: WordedAdoptionMetrics['ruleFirings'][number]) {
    super(firing);
    this.name = firing.name;
    this.firings = firing.firings;
  }
}

export class SegmentOptionResponseDto {
  @ApiProperty({ example: 'srl', description: 'What the filter is narrowed by — the query parameter’s value.' })
  readonly key: string;

  @ApiProperty({ description: 'Its name in the reader’s language.' })
  readonly label: string;

  constructor(option: WordedOption) {
    this.key = option.key;
    this.label = option.label;
  }
}

export class SegmentOptionsResponseDto {
  @ApiProperty({ type: [SegmentOptionResponseDto], description: 'The plans the period’s organizations are on — `none` alone while billing answers none.' })
  readonly plans: SegmentOptionResponseDto[];

  @ApiProperty({ type: [SegmentOptionResponseDto], description: 'The interface languages the period’s events were made in.' })
  readonly locales: SegmentOptionResponseDto[];

  @ApiProperty({ type: [SegmentOptionResponseDto], description: 'The legal forms the period’s events record.' })
  readonly legalForms: SegmentOptionResponseDto[];

  constructor(options: WordedAdoptionMetrics['options']) {
    this.plans = options.plans.map((option) => new SegmentOptionResponseDto(option));
    this.locales = options.locales.map((option) => new SegmentOptionResponseDto(option));
    this.legalForms = options.legalForms.map((option) => new SegmentOptionResponseDto(option));
  }
}

export class MetricsPeriodResponseDto {
  @ApiProperty({ example: '2026-09-02', description: 'The first day, `YYYY-MM-DD`, in Chișinău.' })
  readonly from: string;

  @ApiProperty({ example: '2026-11-30', description: 'The last day, included.' })
  readonly to: string;

  constructor(period: { readonly from: string; readonly to: string }) {
    this.from = period.from;
    this.to = period.to;
  }
}

export class AdoptionMetricsResponseDto {
  @ApiProperty({ type: MetricsPeriodResponseDto })
  readonly period: MetricsPeriodResponseDto;

  @ApiProperty({ type: SegmentOptionsResponseDto, description: 'What each filter may be narrowed to, from the period’s events.' })
  readonly options: SegmentOptionsResponseDto;

  @ApiProperty({ type: MetricFigureResponseDto, description: 'Organizations whose report had its first successful export in the period.' })
  readonly completingOrganizations: MetricFigureResponseDto;

  @ApiProperty({ type: ExportsByFormatResponseDto })
  readonly exportsByFormat: ExportsByFormatResponseDto;

  @ApiProperty({
    type: MetricFigureResponseDto,
    description: 'From a report’s first value saved to its first successful export, averaged, in milliseconds.',
  })
  readonly averageCompletionMs: MetricFigureResponseDto;

  @ApiProperty({ type: MetricFigureResponseDto, description: 'Excel exports as a share of all successful exports, 0 … 1.' })
  readonly exportUsageRate: MetricFigureResponseDto;

  @ApiProperty({ type: [FunnelRowResponseDto], description: 'B1 … B11 in the standard’s order, then review.' })
  readonly funnel: FunnelRowResponseDto[];

  @ApiProperty({ type: [RuleFiringResponseDto], description: 'The rules raised most in the period, most first.' })
  readonly ruleFirings: RuleFiringResponseDto[];

  constructor(metrics: WordedAdoptionMetrics) {
    this.period = new MetricsPeriodResponseDto(metrics.period);
    this.options = new SegmentOptionsResponseDto(metrics.options);
    this.completingOrganizations = new MetricFigureResponseDto(metrics.completingOrganizations);
    this.exportsByFormat = new ExportsByFormatResponseDto(metrics.exportsByFormat);
    this.averageCompletionMs = new MetricFigureResponseDto(metrics.averageCompletionMs);
    this.exportUsageRate = new MetricFigureResponseDto(metrics.exportUsageRate);
    this.funnel = metrics.funnel.map((row) => new FunnelRowResponseDto(row));
    this.ruleFirings = metrics.ruleFirings.map((firing) => new RuleFiringResponseDto(firing));
  }
}
