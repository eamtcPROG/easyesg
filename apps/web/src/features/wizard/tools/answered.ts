import { DISCLOSURE_ORIGIN, isCalculatorFigure, type DisclosureField } from '@easyesg/contracts';
import { isAnswered, type FieldValue } from '@easyesg/validation';
import { fieldAnchor } from '@/lib/field-href';
import { answerOf } from './answers-held';
import { writeKey } from './autosave-state';
import { siteFieldsOf } from './site-fields';
import { STEP_ENTRY, type StepClassificationEntry, type StepEntry } from './step-layout';
import { draftOf } from './values';

/**
 * How much of a step is answered, and what is left of it (task 290; `design_spec.md` S-07 as amended 22 Dec 2026) —
 * one rule for the three things that read it: the *Not answered* tag, the answered line above the questions, and
 * *Show only what's left*.
 *
 * **A question is what somebody answers here**, required or not (project owner, 22 Dec 2026): a figure the platform
 * works out is nobody's to answer, B1's basis for preparation is the report's scope, and a row another module answers
 * is that module's. A derivation input is not a disclosure, and is counted nowhere.
 *
 * **Answered is `@easyesg/validation`'s `isAnswered`** — a value, or a gap declared with its reason — the predicate
 * every other reader judges an answer by (182/17).
 */
export function isQuestion(field: DisclosureField): boolean {
  return field.applicable && !field.derived && !field.followsScope && field.answeredIn === null && !isRunsFigure(field);
}

/** A figure a calculator run wrote, or the reporter's in its place: never typed over, so not asked. */
const isRunsFigure = (field: DisclosureField): boolean =>
  isCalculatorFigure(field.elementKey) && field.origin !== DISCLOSURE_ORIGIN.REPORTED;

/** A question holding nothing — neither an answer nor the default it shows, which the step files on arrival. */
export function isUnanswered(field: DisclosureField): boolean {
  return isQuestion(field) && !isAnswered(answerOf(field)) && draftOf(field) === '';
}

/**
 * The keys of the step's questions as they are laid out, rows the reporter added included.
 *
 * **A classification row is asked once it says what it is about**: a picker with no waste chosen has six empty fields
 * and no question in them. The served row stays unnamed in `entries` after a choice — the choice is the row's own state,
 * and its answers are written under the member — so a member met only among the held answers brings its whole row.
 */
export function questionsOf(input: {
  readonly entries: readonly StepEntry[];
  readonly held: readonly FieldValue[];
}): readonly string[] {
  const asked = new Set<string>();
  const rows = new Map<string, StepClassificationEntry>();
  for (const entry of input.entries) {
    if (entry.kind === STEP_ENTRY.CLASSIFICATION) rows.set(entry.axis, entry);
    if (entry.kind === STEP_ENTRY.CLASSIFICATION && entry.dimensionKey === '') continue;
    for (const field of fieldsOf(entry)) if (isQuestion(field)) asked.add(writeKey(field));
  }
  for (const row of rows.values()) {
    const elements = new Set(row.fields.map((field) => field.elementKey));
    for (const answer of input.held) {
      if (answer.dimensionKey === '' || !elements.has(answer.elementKey) || !isAnswered(answer)) continue;
      for (const field of row.fields) {
        if (isQuestion(field)) asked.add(writeKey({ ...field, dimensionKey: answer.dimensionKey }));
      }
    }
  }
  return [...asked];
}

/** What the answered line says. */
export interface AnsweredLine {
  readonly asked: number;
  readonly answered: number;
}

export function answeredLine(input: {
  readonly questions: readonly string[];
  readonly held: readonly FieldValue[];
}): AnsweredLine {
  const answered = answeredKeys(input.held);
  return {
    asked: input.questions.length,
    answered: input.questions.filter((question) => answered.has(question)).length,
  };
}

/** Every address holding an answer — what the switch hides, read once at its press. */
export function answeredKeys(held: readonly FieldValue[]): ReadonlySet<string> {
  return new Set(held.filter(isAnswered).map((answer) => writeKey(answer)));
}

/**
 * The step with what was answered taken out — the same array while the switch is off.
 *
 * **`hidden` is what was answered when the switch was turned on**, never what is answered now: a card that vanished as
 * its answer left the field would take the reader's place with it. **A group keeps what is worked out beside a part
 * still to answer**, so a total stays with the figure it waits on, and goes whole once none of its parts is left. **A
 * site stays whole while any of its five questions is open** (task 292): a chosen address and a moved pin write to the
 * others, which must be there to be seen changing.
 */
export function leftOf(input: {
  readonly entries: readonly StepEntry[];
  readonly hidden: ReadonlySet<string> | null;
}): readonly StepEntry[] {
  const { entries, hidden } = input;
  if (hidden === null) return entries;
  return entries.flatMap((entry): readonly StepEntry[] => {
    if (entry.kind === STEP_ENTRY.FIELD) return hidden.has(writeKey(entry.field)) ? [] : [entry];
    if (isSite(entry)) return entry.fields.some((field) => !hidden.has(writeKey(field))) ? [entry] : [];
    const fields = entry.fields.filter((field) => !isQuestion(field) || !hidden.has(writeKey(field)));
    return fields.some(isQuestion) ? [{ ...entry, fields }] : [];
  });
}

const isSite = (entry: StepEntry): boolean =>
  entry.kind === STEP_ENTRY.GROUP && siteFieldsOf({ axis: entry.axis, fields: entry.fields }) !== null;

/**
 * The hidden set less the field an address names. A finding's link leads to its field by the address's fragment (task
 * 42.3), and a field the switch hid is on no page to land on.
 */
export function reveal(input: { readonly hidden: ReadonlySet<string>; readonly hash: string }): ReadonlySet<string> {
  const named = [...input.hidden].find((key) => `#${fieldAnchor(key)}` === input.hash);
  if (named === undefined) return input.hidden;
  return new Set([...input.hidden].filter((key) => key !== named));
}

const fieldsOf = (entry: StepEntry): readonly DisclosureField[] =>
  entry.kind === STEP_ENTRY.FIELD ? [entry.field] : entry.fields;
