import {
  COMPLETION_STATUS,
  completionPercent,
  completionStatus,
} from '@api/modules/core/validation/models/roll-up.model';
import {
  SHARED_REPORT_STATE,
  type HeldCopy,
  type SharedFigure,
  type SharedReport,
  type SharedReportSource,
} from '../models/shared-copy.model';

/**
 * The progress row a source makes (task 249.1; OQ-63): filed while its mark stands, and its completion the roll-up's own
 * — `not started` with no percentage for a report never validated, as S-42's board reads one (task 118.3).
 */
export const sharedReportOf = (source: SharedReportSource): SharedReport => ({
  state: source.filedOn === null ? SHARED_REPORT_STATE.DRAFT : SHARED_REPORT_STATE.FILED,
  completionStatus: source.counts === null ? COMPLETION_STATUS.NOT_STARTED : completionStatus(source.counts),
  completionPercent: source.counts === null ? null : completionPercent(source.counts),
  filedOn: source.filedOn,
});

/** A figure's place in its report — the copy's key and the disclosure store's, in one string. */
const placeOf = (figure: SharedFigure): string => JSON.stringify([figure.elementKey, figure.dimensionKey, figure.ordinal]);

const sameReport = (left: SharedReport, right: SharedReport): boolean =>
  left.state === right.state &&
  left.completionStatus === right.completionStatus &&
  left.completionPercent === right.completionPercent &&
  left.filedOn?.date === right.filedOn?.date &&
  left.filedOn?.timezone === right.filedOn?.timezone;

/**
 * Whether the copy one request holds is what its source would make it (task 249.3; FR-229 behaviour 5) — the night's
 * question, asked of each request either side names. **Nothing held agrees with nothing shared**; a copy with no source
 * is one consent has withdrawn and the copy kept, and a source with no copy is a report shared and never copied — each
 * a disagreement. Otherwise the progress row and every figure must match, by place, value and unit, with none extra.
 *
 * **Values compare as the database writes them**: both sides are the same `numeric` read as text, so equal values are
 * equal strings, and a scale the client wrote (`10.50`) is kept on both.
 */
export const copyAgrees = (input: { readonly held: HeldCopy | null; readonly source: SharedReportSource | null }): boolean => {
  const { held, source } = input;
  if (held === null || source === null) return held === null && source === null;
  if (!sameReport(held.report, sharedReportOf(source))) return false;
  if (held.figures.length !== source.figures.length) return false;
  const copied = new Map(held.figures.map((figure) => [placeOf(figure), figure]));
  return source.figures.every((figure) => {
    const twin = copied.get(placeOf(figure));
    return twin !== undefined && twin.value === figure.value && twin.unitCode === figure.unitCode;
  });
};
