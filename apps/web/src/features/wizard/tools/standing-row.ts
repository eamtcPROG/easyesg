import type { FieldValue, Finding } from '@easyesg/validation';

/**
 * A finding about a whole list, on a row the list still has (task 313). The interpreter names ordinal 0 where no row
 * answers what is asked, which is nobody's row once the first one was removed — the field it is said at would not be on
 * the step. **The api moves the same finding the same way** (`list-rows.ts` in `core/disclosure`), so the verdict in the
 * browser and the last run's are one finding.
 *
 * The finding as it came where ordinal 0 is served, or where the element has no row here at all.
 */
export function atStandingRow({
  finding,
  served,
}: {
  readonly finding: Finding;
  readonly served: readonly Pick<FieldValue, 'elementKey' | 'ordinal'>[];
}): Finding {
  const { field } = finding;
  if (field.ordinal !== 0) return finding;
  const ordinals = served.filter((row) => row.elementKey === field.elementKey).map((row) => row.ordinal ?? 0);
  if (ordinals.length === 0 || ordinals.includes(0)) return finding;
  return { ...finding, field: { ...field, ordinal: Math.min(...ordinals) } };
}
