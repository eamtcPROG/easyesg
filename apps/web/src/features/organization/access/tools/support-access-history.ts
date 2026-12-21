import {
  SUPPORT_ACCESS_READ_PURPOSE,
  SUPPORT_ACCESS_STATE,
  type SupportAccessAccess,
  type SupportAccessState,
} from '@easyesg/contracts';
import { STATUS_MEANING, type StatusMeaning } from '@easyesg/ui';

/**
 * S-16's *Support access* as words and meanings (task 238; `design_spec.md` S-16's *Support access* region): which chip a
 * grant's state wears, and what one read under it opened, as the region says it.
 */

/** How many grants one page of the region shows — fewer than the people above, each entry being taller. */
export const SUPPORT_GRANTS_PER_PAGE = 10;

/** Running is the one state asking something of the reader — it can still be ended; waiting is someone else's turn. */
export const supportAccessMeaningOf = (state: SupportAccessState): StatusMeaning => {
  if (state === SUPPORT_ACCESS_STATE.ACTIVE) return STATUS_MEANING.DONE;
  if (state === SUPPORT_ACCESS_STATE.AWAITING) return STATUS_MEANING.WAITING;
  return STATUS_MEANING.INACTIVE;
};

/**
 * What one read opened: the list of reports, one report's sections, or one section — named by its code, which the
 * subject carries after the report's id (`<report>/<module>`). A subject not of that shape names no section.
 */
export const openedBy = (
  access: Pick<SupportAccessAccess, 'purpose' | 'subject'>,
): { readonly purpose: SupportAccessAccess['purpose']; readonly module: string | null } => {
  if (access.purpose !== SUPPORT_ACCESS_READ_PURPOSE.REPORT_MODULE || access.subject === null) {
    return { purpose: access.purpose, module: null };
  }
  const separator = access.subject.lastIndexOf('/');
  return { purpose: access.purpose, module: separator < 0 ? null : access.subject.slice(separator + 1) || null };
};
