import type { Finding } from '@easyesg/validation';
import { METERED_ACTION, type MeteredReportAction } from '@api/contracts/metering.port';
import { COMPLETION_STATUS, completionStatus, type RollUp } from '../models/roll-up.model';

/**
 * What one validation run tells the stream (task 62.5; `architecture.md` §12.5.6's task-69 row (2), (4)) — a pure
 * reading of the run, so every rule of it is a unit spec:
 *
 * - **each module read complete**, keyed by report and module, so the first run to read it complete is the one kept;
 * - **the report read ready to file**, keyed by the report — readiness's own rule, `completionStatus` over the report's
 *   counts, which `readyToFileOf` states in SQL;
 * - **each rule that produced findings, only in a run a person asked for**, its quantity the findings, keyed by the run
 *   and the rule. The worker's daily sweep binds nobody, so its runs record no firing and a report left open does not
 *   repeat its findings every night; it still records completion, which no repetition can inflate.
 */
export function runEvents(input: {
  readonly reportId: string;
  readonly rollUp: RollUp;
  readonly findings: readonly Finding[];
  /** Who asked for the run, `null` for one nobody asked for by hand. */
  readonly evaluatedBy: string | null;
  /** The run's instant, which tells one person's run from their next. */
  readonly evaluatedAt: Date;
}): MeteredReportAction[] {
  const { reportId, evaluatedBy: actorId } = input;
  const events: MeteredReportAction[] = [];
  for (const rolled of input.rollUp.modules) {
    if (completionStatus(rolled) !== COMPLETION_STATUS.COMPLETE) continue;
    events.push({
      action: METERED_ACTION.MODULE_COMPLETED,
      subjectId: `${reportId}/${rolled.module}`,
      reportId,
      actorId,
      moduleKey: rolled.module,
    });
  }
  if (completionStatus(input.rollUp.report) === COMPLETION_STATUS.COMPLETE) {
    events.push({ action: METERED_ACTION.READY_TO_FILE, subjectId: reportId, reportId, actorId });
  }
  if (actorId === null) return events;

  const fired = new Map<string, number>();
  for (const finding of input.findings) fired.set(finding.rule, (fired.get(finding.rule) ?? 0) + 1);
  for (const [ruleKey, quantity] of fired) {
    events.push({
      action: METERED_ACTION.RULE_FIRED,
      subjectId: `${reportId}/${input.evaluatedAt.getTime()}/${ruleKey}`,
      reportId,
      actorId,
      ruleKey,
      quantity,
    });
  }
  return events;
}
