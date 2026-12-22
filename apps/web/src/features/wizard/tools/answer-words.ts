import { DISCLOSURE_KIND, type DisclosureField } from '@easyesg/contracts';
import type { useFormatter } from 'next-intl';
import { decimalForReading } from '@/lib/decimal-input';
import { calendarDay, legalDate } from '@/lib/legal-date';
import { computedFigureOf, computedFigureWords } from './computed-figure';
import { BOOLEAN_CHOICE, COLUMN_OF_KIND, membersOf, VALUE_COLUMN } from './values';

/**
 * **One answer in the reader's words** (task 290) — what a read-only step shows for it, and what *Prior period* says of
 * last year's, so the two read alike: a yes/no as its word, a choice by its label, a figure in the reader's format.
 * Until this task last year's yes was printed *true* and its choice as the taxonomy's own name.
 *
 * **Never a stored member** (the user-facing-text rule): one the taxonomy words nowhere is called by its published code,
 * which a reader can cite, and failing that a neutral word. Looked for among what the field offers, then among what it
 * holds and does not offer (task 260) — a site's country outside the picker's.
 *
 * **A figure the platform worked out is rounded once, a share said as a percentage** (task 211, `tools/computed-figure.ts`);
 * a figure the reporter typed keeps every digit it was typed with. `''` for an answer holding nothing.
 */
export function answerWords(input: {
  readonly field: Pick<DisclosureField, 'kind' | 'options' | 'held' | 'derived' | 'origin' | 'places'>;
  /** The answer in its control's form — `draftOf`'s, or `priorDraftOf`'s for last year's. */
  readonly draft: string;
  readonly words: { readonly unnamed: string; readonly yes: string; readonly no: string };
  readonly format: ReturnType<typeof useFormatter>;
}): string {
  const { field, draft, words, format } = input;
  if (draft === '') return '';
  if (field.kind === DISCLOSURE_KIND.ENUMERATION || field.kind === DISCLOSURE_KIND.ENUMERATION_SET) {
    const members = field.kind === DISCLOSURE_KIND.ENUMERATION_SET ? membersOf(draft) : [draft];
    return members.map((member) => memberWord({ field, member, unnamed: words.unnamed })).join(', ');
  }
  switch (COLUMN_OF_KIND[field.kind]) {
    case VALUE_COLUMN.BOOLEAN:
      return draft === BOOLEAN_CHOICE.YES ? words.yes : words.no;
    case VALUE_COLUMN.NUMERIC: {
      const figure = computedFigureOf(field, draft);
      return figure === null ? decimalForReading({ value: draft, format }) : computedFigureWords({ figure, format });
    }
    case VALUE_COLUMN.DATE: {
      const legal = legalDate(draft);
      return legal === null ? draft : format.dateTime(calendarDay(legal), 'calendar');
    }
    default:
      return draft;
  }
}

/** What one member of a closed list is called. */
export function memberWord(input: {
  readonly field: Pick<DisclosureField, 'options' | 'held'>;
  readonly member: string;
  readonly unnamed: string;
}): string {
  const { field, member, unnamed } = input;
  const matches = (option: { readonly value: string }) => option.value === member;
  const option = field.options?.find(matches) ?? field.held?.find(matches);
  return option?.label ?? option?.code ?? unnamed;
}
