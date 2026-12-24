import type { Locale } from '@easyesg/i18n';
import { DISCLOSURE_KIND } from '@easyesg/vsme';
import type { ElementPrecision, PresentationPrecision } from '@api/contracts/presentation-precision.port';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { columnKey, DEFAULT_FIGURE_COLUMNS } from '../domain/figure-column';
import type { FigureVocabulary } from '../interfaces/figure-vocabulary.interface';
import type { PortfolioReads } from '../interfaces/portfolio-reads.interface';
import type { FigureColumn, OfferedColumn } from '../models/portfolio.model';
import type { ReportRequest } from '../models/report-request.model';
import type { SharedFigure, SharedReport } from '../models/shared-copy.model';
import { ListReportRequests } from '../use-cases/list-report-requests.use-case';
import { FakeOfficerLimitStore, FakeReportRequestStore, MONITOR_ID } from './monitor.fakes';

/** The monitor's copy as the workspace reads it (task 250): progress rows and figures by request, as given. */
export class FakePortfolioReads implements PortfolioReads {
  constructor(
    public readonly shared: Map<string, SharedReport> = new Map(),
    public readonly held: { readonly requestId: string; readonly figure: SharedFigure }[] = [],
    public readonly reminded: Map<string, Date> = new Map(),
  ) {}

  /** The request ids each `figures` call asked about, so a spec can see an officer's read never named another's. */
  readonly asked: (readonly string[])[] = [];

  progress(): Promise<ReadonlyMap<string, SharedReport>> {
    return Promise.resolve(this.shared);
  }

  reminders(): Promise<ReadonlyMap<string, Date>> {
    return Promise.resolve(this.reminded);
  }

  figures(input: { readonly requestIds: readonly string[] }) {
    this.asked.push(input.requestIds);
    return Promise.resolve(this.held.filter((entry) => input.requestIds.includes(entry.requestId)));
  }

  heldMembers(): Promise<readonly FigureColumn[]> {
    const keys = new Map<string, FigureColumn>();
    for (const { figure } of this.held) {
      if (figure.dimensionKey === '') continue;
      const column = { element: figure.elementKey, member: figure.dimensionKey };
      keys.set(columnKey(column), column);
    }
    return Promise.resolve([...keys.values()]);
  }
}

/** The one offered column the fake says does not add up. */
const NOT_ADDED = { element: 'PayGap', member: '' } as const;

/** Offers the seven defaults and every held member, labelled by their key, each adding up but `PayGap`, none with a unit of its own. */
export class FakeFigureVocabulary implements FigureVocabulary {
  readonly locales: Locale[] = [];

  columns(input: { readonly locale: Locale; readonly held: readonly FigureColumn[] }): readonly OfferedColumn[] {
    this.locales.push(input.locale);
    return [...DEFAULT_FIGURE_COLUMNS, NOT_ADDED, ...input.held].map((column) => ({
      ...column,
      label: column.element,
      memberLabel: column.member === '' ? null : column.member,
      additive: column.element !== NOT_ADDED.element,
      kind: column.element === NOT_ADDED.element ? DISCLOSURE_KIND.PERCENT : DISCLOSURE_KIND.NUMERIC,
      unitCodes: [],
    }));
  }
}

/** The places configuration as seeded for the units and the element these specs read (`presentation_precision`). */
export class FakePrecision implements PresentationPrecision, ElementPrecision {
  places(): Readonly<Record<string, number>> {
    return { tCO2e: 2, MWh: 2 };
  }

  elementPlaces(): Readonly<Record<string, number>> {
    return { [NOT_ADDED.element]: 2 };
  }
}

/** S-46's read over given requests, for a monitor, with an officer's limit where one is given. */
export const listingOf = (input: {
  readonly requests: ReportRequest[];
  readonly limits?: Map<string, readonly string[]>;
  readonly now: Date;
}): ListReportRequests =>
  new ListReportRequests(
    new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: 'monitor' })),
    new FakeOfficerLimitStore({}, input.limits ?? new Map<string, readonly string[]>()),
    new FakeReportRequestStore(input.requests),
    () => input.now,
  );
