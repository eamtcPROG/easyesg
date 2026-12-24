import { TAXONOMY_FIELD_CHANGE, type ReviewedField, type TaxonomyFieldChange } from '@easyesg/contracts';

/** What each kind asks of the reporter, in the order they are told: read again, answer, and nothing. */
const TOLD_IN_ORDER: readonly TaxonomyFieldChange[] = [
  TAXONOMY_FIELD_CHANGE.ALTERED,
  TAXONOMY_FIELD_CHANGE.ADDED,
  TAXONOMY_FIELD_CHANGE.REMOVED,
];

/**
 * The kinds of change S-49's list holds, each once (task 291) — so the screen says what to do about each kind that is
 * there and nothing about one that is not.
 */
export const kindsPresent = (fields: readonly ReviewedField[]): readonly TaxonomyFieldChange[] =>
  TOLD_IN_ORDER.filter((kind) => fields.some((field) => field.change === kind));
