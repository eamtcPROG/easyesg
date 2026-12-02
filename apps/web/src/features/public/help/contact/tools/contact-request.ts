import { isSupportTopic, type SubmitSupportRequest } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';

/** S-34's fields as the form holds them — a topic not yet chosen is `''`, which the field's rule refuses. */
export interface ContactFields {
  readonly topic: string;
  readonly question: string;
  readonly replyLocale: Locale;
  readonly name: string;
  readonly email: string;
  /** The report a member names (task 236), or `''` for none. */
  readonly report: string;
  /**
   * The section a member says the question is about, `B1` … `C9`, or `''` for none (task 69.5) — offered once a report
   * is chosen, since task 236.
   */
  readonly module: string;
}

/**
 * The request S-34 sends (tasks 77, 236; FR-212): **a signed-in reader's name and address are never sent** — the
 * account's travel instead, so a form that held stale values cannot send them — and a visitor's are trimmed. A member's
 * report, and a section only with it; the browser's summary for every sender, where one was recognised. `null` for a
 * topic outside the six, which the form's rule stops before it gets here.
 */
export const contactRequestOf = (input: {
  readonly fields: ContactFields;
  readonly signedIn: boolean;
  /** The route's summary of the browser, or `null`. */
  readonly browser: string | null;
  /**
   * Whether an Organization Administrator lets support open the named report (task 238) — sent only with a report, and
   * only for a member; the api refuses it from anyone but an administrator.
   */
  readonly grantAccess: boolean;
}): SubmitSupportRequest | null => {
  const { fields } = input;
  if (!isSupportTopic(fields.topic)) return null;
  // A visitor is not asked either, and the api ignores a visitor's anyway.
  const report = input.signedIn && fields.report !== '' ? fields.report : null;
  return {
    topic: fields.topic,
    question: fields.question.trim(),
    replyLocale: fields.replyLocale,
    ...(input.signedIn ? {} : { name: fields.name.trim(), email: fields.email.trim() }),
    ...(report === null ? {} : { reportId: report }),
    ...(report !== null && fields.module !== '' ? { module: fields.module } : {}),
    ...(input.browser === null ? {} : { browser: input.browser }),
    ...(report !== null && input.grantAccess ? { grantSupportAccess: true } : {}),
  };
};

/** A visitor's address as the form judges it before sending — the shape alone; the api judges it again. */
export const looksLikeEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value.trim());
