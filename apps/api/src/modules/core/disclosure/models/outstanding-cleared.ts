import { isAnswered, type FieldAddress, type FieldValue } from '@easyesg/validation';
import { rowStands, type ListRows } from '../domain/list-rows';

/** One listed field's row as it stands now, and when it was last written. */
export interface CurrentAnswer {
  readonly value: FieldValue;
  readonly updatedAt: Date;
}

const keyOf = (address: FieldAddress): string => `${address.elementKey}\u0000${address.dimensionKey}\u0000${address.ordinal}`;

/**
 * Whether a write has cleared everything the last run listed as outstanding (task 51.2; `architecture.md` §12.5.6's
 * task-51.2 row (4); 182/134's *disclosure supplied* and *section declared omitted*) — **nothing evaluated**, so 182/26
 * stands: judged against the last run's own list.
 *
 * A listed field counts as cleared when it has **left the report's scope** — a section declared omitted takes its
 * fields out — **sits on a row removed since** (task 313), or **holds an answer written since the run**. *Since the run* is what keeps a field held by a
 * consistency finding from clearing on a write that never touched it: it was answered when the run found it wrong, and
 * only an answer given after the run can be the correction. Whether that correction is right is the next check's to
 * say, the backstop 182/134 names. `asked` is `null` where the write could have moved neither the scope nor the rows.
 */
export function outstandingCleared(input: {
  readonly listed: readonly FieldAddress[];
  readonly answers: readonly CurrentAnswer[];
  readonly ranAt: Date;
  readonly asked: { readonly scope: { has(element: string): boolean }; readonly rows: ListRows } | null;
}): boolean {
  if (input.listed.length === 0) return false;
  const answeredSince = new Set(
    input.answers
      .filter((answer) => isAnswered(answer.value) && answer.updatedAt > input.ranAt)
      .map((answer) =>
        keyOf({
          elementKey: answer.value.elementKey,
          dimensionKey: answer.value.dimensionKey ?? '',
          ordinal: answer.value.ordinal ?? 0,
        }),
      ),
  );
  const { asked } = input;
  const isAsked = (field: FieldAddress): boolean =>
    asked === null || (asked.scope.has(field.elementKey) && rowStands({ rows: asked.rows, address: field }));
  return input.listed.every((field) => !isAsked(field) || answeredSince.has(keyOf(field)));
}
