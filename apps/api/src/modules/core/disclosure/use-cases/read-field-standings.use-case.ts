import type { Locale } from '@easyesg/i18n';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { fieldStanding, presentingModule, type FieldStanding, type StandingRow } from '../domain/field-standing';
import { ReportNotFoundError, TaxonomyVersionUnavailableError } from '../errors/report.errors';
import type { ReportStore } from '../interfaces/report-store.interface';
import type { ReadStepQuery } from './read-wizard-step.use-case';

/** What this use case reads of a step — its rows, as `ReadWizardStep` answers them; a spec fakes the rows alone. */
interface StandingStep {
  readonly fields: readonly StandingRow[];
}

/** The one operation of the step read this use case calls — `ReadWizardStep` satisfies it as it stands. */
export type StepReader = { step(query: ReadStepQuery): Promise<StandingStep> };

/**
 * Where each of a few fields stands in one report (task 235; `architecture.md` §12.5.6's task-235 row (4)) — S-33's
 * *Apply this to your report*, asked for the fields an article names.
 *
 * **It answers from the steps S-07 draws, never beside them**: each element's step is read as the wizard reads it, once
 * per module however many elements it presents, so a field this answers *unanswered* is one S-07 shows unanswered, and
 * an element FR-28 rules out, the scope does not ask or the report's pinned version lacks is not answered at all. **The
 * report's own version decides** (DR-4), whatever version the article was written for.
 */
export class ReadFieldStandings {
  constructor(
    private readonly reports: Pick<ReportStore, 'findReport'>,
    private readonly taxonomy: Pick<TaxonomyRegistry, 'taxonomy'>,
    private readonly steps: StepReader,
  ) {}

  async execute(query: {
    readonly reportId: string;
    readonly elementKeys: readonly string[];
    readonly locale: Locale;
  }): Promise<FieldStanding[]> {
    const report = await this.reports.findReport({ reportId: query.reportId });
    // RLS makes "not yours" and "not there" one answer (task 31.3).
    if (report === null) throw new ReportNotFoundError();
    const registered = this.taxonomy.taxonomy({ standard: TAXONOMY_STANDARD.VSME, version: report.taxonomyVersion });
    if (registered === null) throw new TaxonomyVersionUnavailableError();

    const elements = new Map(registered.elements.map((element) => [element.key, element]));
    const steps = new Map<string, Promise<StandingStep>>();
    const standings: FieldStanding[] = [];
    for (const elementKey of new Set(query.elementKeys)) {
      const element = elements.get(elementKey);
      if (element === undefined) continue;
      const module = presentingModule({ element, scope: report.scope, carried: registered.modules });
      if (module === null) continue;
      let step = steps.get(module);
      if (step === undefined) {
        step = this.steps.step({ reportId: query.reportId, module, locale: query.locale });
        steps.set(module, step);
      }
      const standing = fieldStanding({ elementKey, module, fields: (await step).fields });
      if (standing !== null) standings.push(standing);
    }
    return standings;
  }
}
