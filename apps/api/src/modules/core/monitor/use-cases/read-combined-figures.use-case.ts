import { searchFolded, type Locale } from '@easyesg/i18n';
import type { ElementPrecision, PresentationPrecision } from '@api/contracts/presentation-precision.port';
import { combineFigures, type SharedRow } from '../domain/combined-figures';
import { columnKey, DEFAULT_FIGURE_COLUMNS, readColumnKey } from '../domain/figure-column';
import type { FigureVocabulary } from '../interfaces/figure-vocabulary.interface';
import type { PortfolioReads } from '../interfaces/portfolio-reads.interface';
import type { CombinedFigures, OfferedColumn } from '../models/portfolio.model';
import type { SharedReportState } from '../models/shared-copy.model';
import type { ListReportRequests } from './list-report-requests.use-case';
import type { MonitorActor } from './officer-reach';

/** What S-48 asks: the year, the columns as the wire spells them, and the two filters — each optional. */
export interface ReadCombinedFiguresCommand extends MonitorActor {
  readonly locale: Locale;
  readonly year?: number;
  readonly columns?: readonly string[];
  /** Only rows whose figures come from a draft, or from a filed report. */
  readonly from?: SharedReportState;
  /** A search over the client's name, folded as every search is. */
  readonly q?: string;
}

/**
 * S-48's table (task 250.2; FR-224; UC-229; `architecture.md` §12.5.6's task-250 row (3) … (8)): **a row per open
 * request S-46 lists whose named report the copy holds**, of one year — the one asked, or the newest such — cut to an
 * officer's clients by that same read (FR-214; AC-5), then by the filters; the columns asked among those offered, or the
 * seven defaults; and the totals of exactly the rows shown, each amount with the places it is rounded to (task 293). Every read is of the monitor's own tenant (D-18; AC-4).
 */
export class ReadCombinedFigures {
  constructor(
    private readonly requests: ListReportRequests,
    private readonly reads: PortfolioReads,
    private readonly vocabulary: FigureVocabulary,
    private readonly unitPrecision: PresentationPrecision,
    private readonly elementPrecision: ElementPrecision,
  ) {}

  async execute(command: ReadCombinedFiguresCommand): Promise<CombinedFigures> {
    const requests = await this.requests.execute(command);
    const progress = await this.reads.progress();
    const shared: SharedRow[] = requests.flatMap((request) => {
      const report = request.named === null ? undefined : progress.get(request.id);
      return report === undefined
        ? []
        : [
            {
              requestId: request.id,
              relationshipId: request.relationshipId,
              clientOrganizationId: request.clientOrganizationId,
              clientName: request.clientName,
              fiscalYear: request.fiscalYear,
              figuresFrom: report.state,
            },
          ];
    });

    const years = [...new Set(shared.map((row) => row.fiscalYear))].sort((a, b) => b - a);
    const year = command.year ?? years[0] ?? null;
    const term = searchFolded({ text: command.q ?? '', locale: command.locale });
    const collator = new Intl.Collator(command.locale);
    const rows = shared
      .filter(
        (row) =>
          row.fiscalYear === year &&
          (command.from === undefined || row.figuresFrom === command.from) &&
          searchFolded({ text: row.clientName, locale: command.locale }).includes(term),
      )
      .sort((a, b) => collator.compare(a.clientName, b.clientName));

    const offered = this.vocabulary.columns({ locale: command.locale, held: await this.reads.heldMembers() });
    const columns = chosenColumns({ offered, asked: command.columns });
    const figures = rows.length === 0 ? [] : await this.reads.figures({ requestIds: rows.map((row) => row.requestId) });
    const combined = combineFigures({
      rows,
      figures,
      columns,
      precision: { units: this.unitPrecision.places(), elements: this.elementPrecision.elementPlaces() },
    });
    return { years, year, columns, offered, rows: combined.rows, totals: combined.totals };
  }
}

/** The columns asked, in the order asked, those not offered dropped; the defaults where none was asked. */
const chosenColumns = (input: {
  readonly offered: readonly OfferedColumn[];
  readonly asked: readonly string[] | undefined;
}): readonly OfferedColumn[] => {
  const byKey = new Map(input.offered.map((column) => [columnKey(column), column]));
  const asked = input.asked ?? DEFAULT_FIGURE_COLUMNS.map(columnKey);
  const keys = [...new Set(asked.flatMap((key) => {
    const column = readColumnKey(key);
    return column === null ? [] : [columnKey(column)];
  }))];
  return keys.flatMap((key) => {
    const column = byKey.get(key);
    return column === undefined ? [] : [column];
  });
};
