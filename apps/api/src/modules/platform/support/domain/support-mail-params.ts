import { MEMBERSHIP_ROLE, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { SupportRequest } from '../models/support-request.model';
import { supportSenderOrigin } from './support-sender-origin';

/**
 * **What a fact's `select` reads as nothing** (task 236): a message's ICU can choose by a value but cannot ask whether
 * one is blank — `supportSenderOrigin`'s reason — so an absent module, factor set, role, interface language or browser
 * travels as this word, and the fact renders empty and is dropped.
 */
export const SUPPORT_FACT_ABSENT = 'none';

/**
 * **The word a role's fact chooses by** (task 236). The wire value of the administrator is a snake_case token, which the
 * catalogues' identifier check (`message-content.spec.ts`) rightly reads as one when it names a `select` arm; the mail
 * chooses by a word of its own instead. A `Record` over the vocabulary, so a role added without its word does not compile.
 */
const ROLE_WORD: Readonly<Record<MembershipRole, string>> = {
  [MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR]: 'administrator',
  [MEMBERSHIP_ROLE.EDITOR]: 'editor',
  [MEMBERSHIP_ROLE.VIEWER]: 'viewer',
};

/** Whether the request named a report — the `select` the report's two facts read (task 236). */
const REPORT_NAMED = { YES: 'yes', NO: 'no' } as const;

/** Whether the sender let support read the report (task 238) — the `select` the access fact reads. */
const SUPPORT_ACCESS = { GRANTED: 'granted' } as const;

/**
 * The words both of a request's mails are written from (task 236; FR-212 behaviour 3, AC-8; `architecture.md`
 * §12.5.6's task-236 row (2), (6)): support's mail and the sender's copy read **one** set of values, so the copy carries
 * exactly what support was shown, and a fact added to one is in the other the day it is added.
 *
 * **The year travels as text**, since ICU would give a number a separator (`2 026` in Russian) — the reminder's reason.
 */
export const supportMailParams = (request: SupportRequest): Record<string, string> => {
  const { report, role, interfaceLocale, browser, grantsSupportAccess } = request.context;
  return {
    reference: request.reference,
    senderName: request.sender.name,
    senderEmail: request.sender.email,
    senderOrigin: supportSenderOrigin(request.sender),
    organizationName: request.sender.organizationName ?? '',
    topic: request.topic,
    replyLocale: request.replyLocale,
    question: request.question,
    // The module a member named (task 69.5).
    module: request.moduleKey ?? SUPPORT_FACT_ABSENT,
    reportNamed: report === null ? REPORT_NAMED.NO : REPORT_NAMED.YES,
    reportEntity: report?.entityName ?? '',
    reportYear: report === null ? '' : String(report.fiscalYear),
    taxonomyVersion: report?.taxonomyVersion ?? '',
    factorSet: report?.factorSet ?? SUPPORT_FACT_ABSENT,
    role: role === null ? SUPPORT_FACT_ABSENT : ROLE_WORD[role],
    interfaceLocale: interfaceLocale ?? SUPPORT_FACT_ABSENT,
    browser: browser ?? SUPPORT_FACT_ABSENT,
    // Task 238: support may read the report for 24 hours from sending; the mail says so and when it ends.
    supportAccess: grantsSupportAccess && report !== null ? SUPPORT_ACCESS.GRANTED : SUPPORT_FACT_ABSENT,
  };
};
