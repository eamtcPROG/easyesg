/** What the document says its *Omissions and findings* page holds. `unresolved` is null where no check has run. */
export interface OmissionCount {
  readonly omitted: number;
  readonly unresolved: number | null;
}

const whole = (value: string | undefined): number | null => {
  if (value === undefined || value === '') return null;
  const count = Number(value);
  return Number.isInteger(count) && count >= 0 ? count : null;
};

/**
 * The two counts the document's own page carries (task 291) — read from its data rather than counted from the report
 * again, so the list beside the document and the page in it cannot disagree. `null` where the page states none, which
 * draws no count rather than a zero nobody measured.
 */
export function omissionCount(page: HTMLElement | null): OmissionCount | null {
  const omitted = whole(page?.dataset.omitted);
  return omitted === null ? null : { omitted, unresolved: whole(page?.dataset.unresolved) };
}
