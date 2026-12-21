import type { Locale } from '@easyesg/i18n';
import type { Appearance } from '@api/modules/identity/account/models/account.model';
import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';

/**
 * What kind of thing a change was made to, as a member's export says it (task 198; `architecture.md` §12.5.6's task-198
 * row (1)). **The kind and never the thing**: which answer, whose membership and what was typed are the organization's,
 * and D-5 gives the platform no standing read of them. One member per audited table that reads as a thing of its own;
 * `domain/changed-record.ts` holds which table is which.
 */
export const CHANGED_RECORD = {
  ORGANIZATION: 'organization',
  MEMBERSHIP: 'membership',
  INVITATION: 'invitation',
  RELATIONSHIP: 'relationship',
  ENTITY: 'entity',
  SITE: 'site',
  SUBSIDIARY: 'subsidiary',
  PERIOD: 'period',
  REPORT: 'report',
  REPORT_ANSWER: 'report_answer',
  DERIVATION_INPUT: 'derivation_input',
  CALCULATOR_LINE: 'calculator_line',
  COLLEAGUE_CLIENTS: 'colleague_clients',
  ACCESS_CODE: 'access_code',
  REPORT_REQUEST: 'report_request',
  /** A table audited once and no longer, whose rows the trail keeps: said as a record, since nothing names it now. */
  OTHER: 'other',
} as const;

export type ChangedRecord = (typeof CHANGED_RECORD)[keyof typeof CHANGED_RECORD];

export const CHANGE_ACTION = { ADDED: 'added', CHANGED: 'changed', REMOVED: 'removed' } as const;

export type ChangeAction = (typeof CHANGE_ACTION)[keyof typeof CHANGE_ACTION];

/** One organization the person is or was a member of. */
export interface MemberMembership {
  readonly organizationName: string;
  readonly role: MembershipRole;
  readonly from: Date;
  /** When their access ended, or `null` while it stands. */
  readonly until: Date | null;
}

/** One record the person added, changed or removed, at one moment. */
export interface MemberChange {
  readonly at: Date;
  /** `null` where the organization is no longer on the platform, whose trail outlives it. */
  readonly organizationName: string | null;
  readonly record: ChangedRecord;
  readonly action: ChangeAction;
}

/** The data about a member that their portability request answers (182/128), as it is held. */
export interface MemberData {
  readonly profile: {
    readonly email: string;
    readonly givenName: string | null;
    readonly familyName: string | null;
    readonly jobTitle: string | null;
    readonly phone: string | null;
    readonly locale: Locale;
    /** The language every message to this person is written in (FR-169), which the file's words follow. */
    readonly emailLocale: Locale;
    readonly exportLocale: Locale;
    readonly appearance: Appearance;
    readonly registeredAt: Date;
    readonly emailConfirmedAt: Date | null;
  };
  readonly memberships: readonly MemberMembership[];
  /** Oldest first. */
  readonly changes: readonly MemberChange[];
}

/**
 * The file itself (row (3)): English names a program can rely on in every language, values a person reads in their own —
 * so no code, table or id is in it — and instants as ISO 8601 in UTC. **A file's format, not the wire's**: an api
 * answers epoch milliseconds, and this is read by whoever the person takes it to.
 */
export interface MemberExportFile {
  readonly generatedAt: string;
  /** The language the worded values are in. */
  readonly language: Locale;
  readonly profile: {
    readonly email: string;
    readonly givenName: string | null;
    readonly familyName: string | null;
    readonly jobTitle: string | null;
    readonly phone: string | null;
    readonly interfaceLanguage: Locale;
    readonly messageLanguage: Locale;
    readonly exportLanguage: Locale;
    readonly appearance: string;
    readonly registeredAt: string;
    readonly emailConfirmedAt: string | null;
  };
  readonly memberships: readonly {
    readonly organization: string;
    readonly role: string;
    readonly from: string;
    readonly until: string | null;
  }[];
  readonly changes: readonly {
    readonly at: string;
    readonly organization: string | null;
    readonly record: string;
    readonly action: string;
  }[];
}
