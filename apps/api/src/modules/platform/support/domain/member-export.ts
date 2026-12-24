import { orderedCategories, PERSONAL_DATA_CATEGORY, type PersonalDataCategory } from '../models/data-subject-request.model';
import type { MemberData, MemberExportFile } from '../models/member-export.model';

/** A word of `platform.support.member_export`, by its key beneath that namespace, in the file's language. */
export type MemberExportWords = (key: string) => string;

const instant = (at: Date): string => at.toISOString();
const instantOrNull = (at: Date | null): string | null => (at === null ? null : instant(at));

/**
 * A member's data as the file states it (task 198; `architecture.md` §12.5.6's task-198 row (3)). **Every closed value is
 * a word**, so what reaches the person holds no code of the platform's; the names are English and the same in every
 * language, so a program that reads one person's file reads another's.
 */
export const memberExportFile = (input: {
  readonly member: MemberData;
  readonly generatedAt: Date;
  readonly say: MemberExportWords;
}): MemberExportFile => {
  const { member, generatedAt, say } = input;
  const { profile } = member;
  return {
    generatedAt: instant(generatedAt),
    language: profile.emailLocale,
    profile: {
      email: profile.email,
      givenName: profile.givenName,
      familyName: profile.familyName,
      jobTitle: profile.jobTitle,
      phone: profile.phone,
      interfaceLanguage: profile.locale,
      messageLanguage: profile.emailLocale,
      exportLanguage: profile.exportLocale,
      appearance: say(`appearances.${profile.appearance}`),
      registeredAt: instant(profile.registeredAt),
      emailConfirmedAt: instantOrNull(profile.emailConfirmedAt),
    },
    memberships: member.memberships.map((membership) => ({
      organization: membership.organizationName,
      role: say(`roles.${membership.role}`),
      from: instant(membership.from),
      until: instantOrNull(membership.until),
    })),
    changes: member.changes.map((change) => ({
      at: instant(change.at),
      organization: change.organizationName,
      record: say(`records.${change.record}`),
      action: say(`actions.${change.action}`),
    })),
  };
};

/** The categories the file holds anything of — what its record says was exported (row (4)). The profile always is. */
export const exportedCategories = (member: MemberData): readonly PersonalDataCategory[] =>
  orderedCategories([
    PERSONAL_DATA_CATEGORY.PROFILE,
    ...(member.memberships.length > 0 ? [PERSONAL_DATA_CATEGORY.MEMBERSHIPS] : []),
    ...(member.changes.length > 0 ? [PERSONAL_DATA_CATEGORY.CHANGE_HISTORY] : []),
  ]);

/** Named by the ticket, so it names nobody in a downloads folder or a mailbox. */
export const memberExportFileName = (reference: string): string => `easyesg-${reference}.json`;
