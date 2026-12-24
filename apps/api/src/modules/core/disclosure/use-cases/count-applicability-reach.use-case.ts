import { readApplicabilityRules } from '../domain/applicability-rules-reader';
import type { ApplicabilityHistory } from '../interfaces/applicability-notice.interface';
import type { ApplicabilityReachQuestions } from '../interfaces/applicability-reach.interface';
import type { FindObligedReports } from './find-obliged-reports';

export interface CountApplicabilityReachCommand {
  readonly countId: string;
}

/**
 * How many a threshold change would reach, counted on the worker before it is published (task 296; UX-123, DR-10) —
 * the notice's own reading, `FindObligedReports`, over the rules in force and the ones proposed, and **two numbers
 * written**: neither which organizations nor which reports.
 *
 * A question gone before the worker came to it is nobody's any more and is left. Rules that cannot be read **throw**,
 * leaving the question unanswered, which the console says rather than showing a number that is not one.
 */
export class CountApplicabilityReach {
  constructor(
    private readonly questions: ApplicabilityReachQuestions,
    private readonly history: ApplicabilityHistory,
    private readonly obliged: FindObligedReports,
  ) {}

  async execute({ countId }: CountApplicabilityReachCommand): Promise<void> {
    const question = await this.questions.question({ id: countId });
    if (question === null) return;

    const before = await this.history.rulesAt({ standard: question.standard, revision: question.leavingRevision });
    const after = readApplicabilityRules(question.proposed)?.rules ?? null;
    if (before === null || after === null) {
      throw new Error(`Applicability reach ${countId} compares rules that cannot be read; it stays uncounted.`);
    }

    let organizations = 0;
    let reports = 0;
    await this.obliged.forEach({ before, after }, ({ reportIds }) => {
      organizations += 1;
      reports += reportIds.length;
    });
    await this.questions.answer({ id: countId, organizations, reports });
  }
}
