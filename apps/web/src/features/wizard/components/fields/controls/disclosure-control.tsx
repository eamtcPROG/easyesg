'use client';

import {
  DISCLOSURE_KIND,
  type DisclosureOption,
  type DisclosureField as DisclosureFieldShape,
  type DisclosureValueWrite,
} from '@easyesg/contracts';
import { DateField, RadioGroup, Select, TextArea, TextField } from '@easyesg/ui';
import { ANSWER_MAX_LENGTH, answerIsTooLong } from '@easyesg/validation';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, type FocusEvent } from 'react';
import { decimalForReading } from '@/lib/decimal-input';
import { NumberField } from '@/shared/number-field';
import {
  BOOLEAN_CHOICE,
  COLUMN_OF_KIND,
  VALUE_COLUMN,
  draftOf,
  storedDraftOf,
  writeFor,
} from '../../../tools/values';
import { computedFigureOf, computedFigureWords } from '../../../tools/computed-figure';
import { CHOICE_CONTROL, choiceOf } from '../../../tools/option-cards';
import { FIELD_MESSAGES } from '../shared/step-messages';
import { ChoiceSet } from './choice-set';
import styles from '../styles/step.module.css';

/**
 * The control for one field's kind — the slot §6.2's anatomy leaves open (task 35.2).
 *
 * **Ten kinds, four controls, one commit rule.** A control commits on blur (FR-37, UX-34) — or, for
 * a choice, on the choice — and only when the draft differs from what the field last committed, so
 * tabbing through a step writes nothing. The draft is the input's own `useState`: one value nothing
 * else moves with, which is the case the reducer rule leaves to a single state.
 *
 * **The visible label is the group's, and it is the input's programmatic label.** UX-110 requires
 * *"a programmatically associated visible label"*, and §6.2's anatomy draws the words once — so the
 * input carries `aria-labelledby` pointing at `DisclosureField`'s visible label (the association
 * that outranks a `<label for>` in name computation), and its own `<label>` is visually hidden
 * rather than rendered as a second copy of the words; it stays for click-to-focus. `labelHidden` is
 * `Select`'s existing answer, extended to the text controls for this caller. The long choice's `Select` keeps the
 * hidden label as its name: Radix's trigger takes no `aria-labelledby` through this API. The option cards do not need
 * that exception — their group is named by the visible question itself (task 179.2's review).
 *
 * **Three of those controls arrived with B1** (task 36.2), which is where the plan said they would.
 * `enumeration` is a `Select` over the members task 91.1 put on the read; `enumeration_set` is
 * `ChoiceSet`, a Combobox and the chosen list; `text_block` is the narrative field, which is
 * `TextArea` carrying UX-19's length indication. Each is a different control rather than a flag on
 * an existing one, which is how `Combobox` and `DateField` entered the inventory too. **Still
 * generic, with its owner named**: numeric kinds carry no unit chooser, because the read carries no
 * unit list (UX-14, task 91.4 — `unit_code` stays null until a module sets it).
 *
 * **A pre-filled value commits on blur even though nobody typed it** (FR-27, UX-34). The draft opens
 * at `draftOf` — stored, else the platform's default — while *committed* opens at `storedDraftOf`,
 * which is the stored value alone. The two differ exactly when a default is showing, so leaving the
 * field writes it; §12.5.6's task-91.2 row is what that implements, and `outstandingDefaults` is
 * what covers the fields nobody ever focuses.
 *
 * **A number that is not a number is refused at the field and never sent.** The column is
 * `numeric`; the database would refuse it with a message no reader can act on. The refusal here is
 * NFR-79's three parts, inline, and the draft is kept so nothing typed is lost.
 *
 * **A number is `NumberField`'s since task 220** — read by the language's own marks, asked about where it reads two
 * ways, and shown in the reader's format at rest — so the draft a numeric field holds is the canonical decimal, and
 * this control's own text handling serves the other columns alone.
 */
export function DisclosureControl({
  field,
  readOnly,
  labelledBy,
  describedBy,
  unit,
  onCommit,
}: {
  readonly field: DisclosureFieldShape;
  readonly readOnly: boolean;
  /** The id of the visible label the input is named by. */
  readonly labelledBy: string;
  /**
   * The ids of the field's help and, where it shows one, its message, which every kind's control is described by
   * (task 241; UX-17): the anatomy draws the words, and this control is what a screen reader is on when it needs them.
   */
  readonly describedBy: string;
  /** The unit's words as the reader reads them, said back with what a number was recorded as (task 221). */
  readonly unit?: string | null;
  readonly onCommit: (write: DisclosureValueWrite) => void;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const format = useFormatter();
  // One value, because its three parts move together (the reducer rule): `draft` is what the input
  // shows, `committed` is what this control last sent, `server` is what the field arrived holding.
  // A blur with `draft === committed` writes nothing.
  const [values, setValues] = useState<ControlValues>(() => ({
    draft: draftOf(field),
    // The STORE's value, not the shown one: their difference is a default awaiting the reporter's
    // acceptance, and seeding both from `draftOf` would discard every pre-filled value silently.
    committed: storedDraftOf(field),
    server: draftOf(field),
  }));
  // **Never the element key.** `EnergyConsumptionFromFuels` is the example the root file's
  // user-facing-text rule uses by name; a catalogue this locale lacks is a content gap, and the
  // reader gets a neutral word rather than the taxonomy's.
  const label = field.label ?? t('unnamed');
  const column = COLUMN_OF_KIND[field.kind];

  // **An acknowledgement this control did not send still reaches the input.** A queue restored from
  // an earlier tab drains after the page rendered, so the server's value arrives while the input
  // shows the old one; task 35.3's return-path journey is the case. Adopted only while the control
  // holds no edit of its own (`draft === committed`), so typing is never overwritten. Adjusting
  // state from a changed prop during render is React's own idiom for this, not an effect.
  const server = draftOf(field);
  if (server !== values.server) {
    setValues(
      values.draft === values.committed
        ? { draft: server, committed: server, server }
        : { ...values, server },
    );
  }
  const { draft } = values;

  if (readOnly) {
    if (field.kind === DISCLOSURE_KIND.ENUMERATION_SET) {
      return (
        <ChoiceSet
          options={field.options ?? []}
          held={field.held ?? NOTHING_HELD}
          draft={draft}
          onCommit={() => undefined}
          readOnly
          labelledBy={labelledBy}
          label={label}
        />
      );
    }
    // **A computed or derived figure is shown rounded** — once, half-up, to the places the step read serves its field,
    // its unit's or its element's, and a share as a percentage (tasks 39.3, 211; §12.5.6's task-211 row): the rule S-09,
    // the PDF and the Excel export round by. A figure the reporter typed keeps every digit it was typed with: it is an
    // answer, not a computation (`computedFigureOf` answers `null` for it) — laid out in the reader's format since task
    // 220 (UX-96).
    const figure = computedFigureOf(field, draft);
    const shown =
      field.kind === DISCLOSURE_KIND.ENUMERATION
        ? enumerationWord(field, draft, t('unnamed'))
        : column === VALUE_COLUMN.BOOLEAN
          ? booleanLabel(draft, { yes: t('yes'), no: t('no') })
          : figure !== null
            ? computedFigureWords({ figure, format })
            : column === VALUE_COLUMN.NUMERIC
              ? decimalForReading({ value: draft, format })
              : draft;
    // A computed figure holding none is not unanswered — nobody answers it — but not worked out yet (task 254).
    return shown === '' ? (
      <p className={styles.readOnlyEmpty}>{field.derived ? t('notWorkedOut') : t('unanswered')}</p>
    ) : (
      <p className={styles.readOnlyValue}>{shown}</p>
    );
  }

  /** Commit a draft-form value: `''` clears, anything else is the column's value. */
  const commit = (asDraft: string) => {
    if (asDraft === values.committed) return;
    setValues({ ...values, draft: asDraft, committed: asDraft });
    onCommit(writeFor(field, asDraft === '' ? null : asDraft));
  };
  const setDraft = (next: string) => setValues({ ...values, draft: next });

  const onTextBlur = (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const raw = event.currentTarget.value;
    // A text longer than the template's cell is refused at the field and never sent (task 259), as a number that is
    // not one is: the write would refuse it, and the draft stays so nothing typed is lost.
    if (answerIsTooLong(raw)) return;
    commit(raw.trim() === '' ? '' : raw);
  };
  // NFR-79's three parts, at the field, while the draft is past the bound — the api's own refusal of the same value.
  const lengthError = answerIsTooLong(draft) ? t('tooLong', { maximum: ANSWER_MAX_LENGTH }) : undefined;

  if (field.kind === DISCLOSURE_KIND.ENUMERATION_SET) {
    return (
      <ChoiceSet
        options={field.options ?? []}
        held={field.held ?? NOTHING_HELD}
        draft={draft}
        onCommit={commit}
        readOnly={false}
        labelledBy={labelledBy}
        describedBy={describedBy}
        label={label}
      />
    );
  }

  // **A short choice is cards, a long one a select** (task 179.2): which, and what each answer is called, are
  // `tools/option-cards.ts`' — the two controls take the same answers and commit the same way, on the choice, and
  // neither has a way back to *unanswered*: a radio group has none, and Radix reserves the select's `''` for its
  // placeholder. The cards are named by the field's visible question (UX-110), as the text controls are.
  const choice = choiceOf({ field, words: { unnamed: t('unnamed'), yes: t('yes'), no: t('no') } });
  if (choice !== null && choice.control === CHOICE_CONTROL.CARDS) {
    return (
      <RadioGroup
        labelledBy={labelledBy}
        describedBy={describedBy}
        options={choice.answers}
        value={draft === '' ? undefined : draft}
        onValueChange={(next) => commit(next)}
      />
    );
  }
  if (choice !== null) {
    return (
      <Select
        label={label}
        labelHidden
        placeholder={t('choose')}
        value={draft === '' ? undefined : draft}
        onValueChange={(next) => commit(next)}
        options={choice.answers}
        describedBy={describedBy}
      />
    );
  }

  switch (column) {
    case VALUE_COLUMN.DATE:
      return (
        <DateField
          label={label}
          labelHidden
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={onTextBlur}
        />
      );
    case VALUE_COLUMN.NUMERIC:
      return (
        <NumberField
          label={label}
          labelHidden
          labelledBy={labelledBy}
          describedBy={describedBy}
          value={draft}
          invalidWords={t('invalidNumber')}
          unit={unit}
          onCommit={(value) => {
            commit(value ?? '');
            return null;
          }}
        />
      );
    default:
      return field.kind === DISCLOSURE_KIND.TEXT_BLOCK ? (
        <TextArea
          label={label}
          labelHidden
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={onTextBlur}
          error={lengthError}
          // UX-19's length indication, counted against the one hard limit the standard's file imposes (task 259) —
          // in UTF-16 units, as the template counts. No soft target: no reference corpus exists, which the owner
          // deferred rather than let a plausible number read as guidance from the standard.
          count={t('length', { count: draft.length, maximum: ANSWER_MAX_LENGTH })}
        />
      ) : (
        <TextField
          label={label}
          labelHidden
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={onTextBlur}
          error={lengthError}
          {...(field.kind === DISCLOSURE_KIND.YEAR ? YEAR_INPUT : {})}
        />
      );
  }
}

/**
 * **A calendar year is typed as one** (task 79.3; NFR-34): numerals on a phone's keypad, and no more than four of them.
 * The kind is stored as text by design, so this is the form's field-level shape and nothing more — the write refuses
 * anything but four digits, and the refusal is what a pasted *2O23* meets.
 */
const YEAR_INPUT = { inputMode: 'numeric', maxLength: 4 } as const;

/** One empty list for every field holding nothing it does not offer — stable, since `ChoiceSet` memoizes over it. */
const NOTHING_HELD: readonly DisclosureOption[] = [];

interface ControlValues {
  readonly draft: string;
  readonly committed: string;
  readonly server: string;
}

function booleanLabel(draft: string, words: { readonly yes: string; readonly no: string }): string {
  if (draft === BOOLEAN_CHOICE.YES) return words.yes;
  if (draft === BOOLEAN_CHOICE.NO) return words.no;
  return '';
}

/**
 * What a chosen enumeration member is called, read-only.
 *
 * The stored value is the member's taxonomy-qualified name, so falling back to it would print
 * `vsme:IndividualMember` at a reporter — the exact shape the user-facing-text rule forbids. The
 * classification's own code is the honest middle step; a neutral word is the floor. **Found among what the field offers,
 * then among what it holds and does not offer** (task 260) — a site's country outside the picker's.
 */
function enumerationWord(
  field: Pick<DisclosureFieldShape, 'options' | 'held'>,
  draft: string,
  unnamed: string,
): string {
  if (draft === '') return '';
  const chosen = [...(field.options ?? []), ...(field.held ?? [])].find((option) => option.value === draft);
  return chosen?.label ?? chosen?.code ?? unnamed;
}
