import { isLocale, type Locale } from '@easyesg/i18n';
import { type ContactReport, sectionsOf } from './contact-reports';
import type { ContactFields } from './contact-request';

/**
 * S-34's draft, as the browser keeps it (task 236; `architecture.md` §12.5.6's task-236 row (4)): the form's fields as
 * typed. **Read back validated, never cast** — the store is the browser's, so anything may be in it — and fitted to what
 * the reader has now: a report they no longer see, or a section its scope does not ask, is dropped, the rest kept.
 */
const FIELD_NAMES = ['topic', 'question', 'name', 'email', 'report', 'module'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The fields a stored draft holds, or `null` where it holds no draft at all. */
export const storedDraftOf = (stored: unknown): ContactFields | null => {
  if (!isRecord(stored) || !isLocale(stored.replyLocale)) return null;
  if (!FIELD_NAMES.every((name) => typeof stored[name] === 'string')) return null;
  const text = (name: (typeof FIELD_NAMES)[number]) => stored[name] as string;
  return {
    topic: text('topic'),
    question: text('question'),
    replyLocale: stored.replyLocale,
    name: text('name'),
    email: text('email'),
    report: text('report'),
    module: text('module'),
  };
};

/** A draft fitted to the reports offered now — a visitor's names none, so theirs keeps no report or section. */
export const restoredDraftOf = (input: {
  readonly draft: ContactFields;
  readonly reports: readonly ContactReport[];
}): ContactFields => {
  const report = input.reports.find((offered) => offered.id === input.draft.report) ?? null;
  const section =
    report !== null && (sectionsOf(report.scope) as readonly string[]).includes(input.draft.module) ? input.draft.module : '';
  return { ...input.draft, report: report?.id ?? '', module: section };
};

/** Whether the fields hold anything a reader typed or chose — an untouched form is not worth keeping. */
export const holdsDraft = (input: { readonly fields: ContactFields; readonly startedIn: Locale }): boolean =>
  input.fields.topic !== '' ||
  input.fields.question.trim() !== '' ||
  input.fields.name.trim() !== '' ||
  input.fields.email.trim() !== '' ||
  input.fields.replyLocale !== input.startedIn;
