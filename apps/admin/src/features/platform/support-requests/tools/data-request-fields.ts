import {
  DATA_SUBJECT_REQUEST_KIND,
  PERSONAL_DATA_CATEGORY,
  isDataSubjectRequestKind,
  type DataSubjectRequestKind,
  type DataSubjectRequestRecord,
  type PersonalDataCategory,
  type RecordDataSubjectRequest,
} from '@easyesg/contracts';

/** What the form was opened on: a request's row, whose reference it carries in, or a standing record to correct. */
export const DATA_REQUEST_SUBJECT = {
  TICKET: 'ticket',
  RECORD: 'record',
} as const;

export type DataRequestSubject =
  | { readonly kind: typeof DATA_REQUEST_SUBJECT.TICKET; readonly reference: string }
  | { readonly kind: typeof DATA_REQUEST_SUBJECT.RECORD; readonly record: DataSubjectRequestRecord };

/** What a select holds before anything is chosen in it. */
export const NO_KIND = '' as const;

/** The form's fields. */
export interface DataRequestFields {
  readonly reference: string;
  readonly kind: DataSubjectRequestKind | typeof NO_KIND;
  readonly fulfilledOn: string;
  readonly categories: readonly PersonalDataCategory[];
  readonly retained: readonly PersonalDataCategory[];
}

/** A ticket's reference as a person types one — the api reads either case and drops the spaces around it. */
export const TICKET_REFERENCE_SHAPE = /^\s*SR-\d{6,20}\s*$/iu;

const CATEGORIES: readonly PersonalDataCategory[] = Object.values(PERSONAL_DATA_CATEGORY);

/** A request starts empty but for its reference; a correction starts from what the record says. */
export const dataRequestFieldsOf = (subject: DataRequestSubject): DataRequestFields =>
  subject.kind === DATA_REQUEST_SUBJECT.TICKET
    ? { reference: subject.reference, kind: NO_KIND, fulfilledOn: '', categories: [], retained: [] }
    : {
        reference: subject.record.reference,
        kind: subject.record.kind,
        fulfilledOn: subject.record.fulfilledOn.date,
        categories: subject.record.categories,
        retained: subject.record.retained,
      };

/** Only an erasure keeps anything (`architecture.md` §12.5.6's task-196 row (3)). */
export const keepsData = (kind: DataRequestFields['kind']): boolean => kind === DATA_SUBJECT_REQUEST_KIND.ERASURE;

/** What one set offers: every category the other has not taken, since none is both erased and kept. */
export const categoriesBeside = (taken: readonly PersonalDataCategory[]): readonly PersonalDataCategory[] =>
  CATEGORIES.filter((category) => !taken.includes(category));

/** A set with one category ticked or cleared, in the vocabulary's order whatever order they were pressed in. */
export const withCategory = (input: {
  readonly chosen: readonly PersonalDataCategory[];
  readonly category: PersonalDataCategory;
  readonly ticked: boolean;
}): readonly PersonalDataCategory[] =>
  CATEGORIES.filter((candidate) =>
    candidate === input.category ? input.ticked : input.chosen.includes(candidate),
  );

/**
 * What is sent. **The kept set goes only with an erasure**: one ticked before another kind was chosen is the form's
 * leftover, not an answer. `null` while no kind is chosen, which the field refuses before this is asked.
 */
export const dataRequestBodyOf = (input: {
  readonly fields: DataRequestFields;
  readonly subject: DataRequestSubject;
}): RecordDataSubjectRequest | null => {
  const { fields, subject } = input;
  if (!isDataSubjectRequestKind(fields.kind)) return null;
  return {
    reference: fields.reference.trim(),
    kind: fields.kind,
    fulfilledOn: fields.fulfilledOn,
    categories: [...fields.categories],
    retained: keepsData(fields.kind) ? [...fields.retained] : [],
    corrects: subject.kind === DATA_REQUEST_SUBJECT.RECORD ? subject.record.id : null,
  };
};
