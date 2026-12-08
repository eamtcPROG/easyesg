import { NOTIFICATION_CATEGORY, type NotificationCategoryKey } from '@api/contracts/notification.port';
import { EXPORT_STATUS } from '@api/modules/core/export/constants/export.constants';
import { EMAIL_CARD, EMAIL_TONE, type EmailCard, type EmailTone } from './email-vocabulary';

/**
 * Which blocks each category's email carries beyond the anatomy every email shares (task 225; §12.5.6's task-225 row
 * (6)). **A `Record` over the category vocabulary**, so a category added to `NOTIFICATION_CATEGORY` without a layout
 * does not compile — the arrangement `NOTIFICATION_SPECIMEN` uses for the same reason. The words of a card are the
 * catalogue's (`…email.card.*`); what this file holds is shape, which is code's.
 */
export interface EmailLayout {
  /** The card that follows the heading, if the message is about one thing. */
  readonly card?: EmailCard;
  /** The state the card's chip and badge are drawn in, read from the message's own params. */
  readonly tone?: (params: Readonly<Record<string, unknown>>) => EmailTone;
  /** A param holding lines, drawn one per row after the intro — a field list, one module a line. */
  readonly list?: string;
  /**
   * A param holding files, drawn as a titled block of rows after the list (task 237): each row a record whose `state`
   * names its words, `…email.files.<state>`, interpolated with the row's own values, and whose `link`, where it has
   * one, opens the file.
   */
  readonly files?: string;
}

const PLAIN: EmailLayout = {};
const REPORT: EmailLayout = { card: EMAIL_CARD.REPORT };
const REPORT_NEEDING_ATTENTION: EmailLayout = { card: EMAIL_CARD.REPORT, tone: () => EMAIL_TONE.ATTENTION };

export const EMAIL_LAYOUT: Readonly<Record<NotificationCategoryKey, EmailLayout>> = {
  [NOTIFICATION_CATEGORY.EMAIL_VERIFICATION]: PLAIN,
  [NOTIFICATION_CATEGORY.PASSWORD_RESET]: PLAIN,
  [NOTIFICATION_CATEGORY.INVITATION]: { card: EMAIL_CARD.ORGANIZATION },
  [NOTIFICATION_CATEGORY.ADMIN_INVITATION]: PLAIN,
  [NOTIFICATION_CATEGORY.MANUAL_REMINDER]: REPORT,
  [NOTIFICATION_CATEGORY.REPORT_UPDATE]: REPORT,
  [NOTIFICATION_CATEGORY.OUTSTANDING_REPORT]: { ...REPORT_NEEDING_ATTENTION, list: 'fields' },
  [NOTIFICATION_CATEGORY.REPORT_DEADLINE]: REPORT_NEEDING_ATTENTION,
  [NOTIFICATION_CATEGORY.EXPORT_FINISHED]: {
    card: EMAIL_CARD.FILE,
    tone: (params) => (params.outcome === EXPORT_STATUS.FAILED ? EMAIL_TONE.ERROR : EMAIL_TONE.SUCCESS),
  },
  // The request itself is the message — its words in the intro, its reference and topic as facts (task 77).
  // And since task 237 a member's files, each linked where it was found clean.
  [NOTIFICATION_CATEGORY.SUPPORT_REQUEST]: { files: 'files' },
  // The sender's copy reads as the request does: their words, then what travelled with them as facts (task 236).
  // Its files are named with what became of each, and linked to nobody: the sender holds them already (task 237).
  [NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY]: { files: 'files' },
  // An advisor relationship is between two organizations: the card names the other one, by its monogram (task 121.1).
  [NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]: { card: EMAIL_CARD.ORGANIZATION },
  [NOTIFICATION_CATEGORY.MONITORING_CLIENT_INVITATION]: { card: EMAIL_CARD.ORGANIZATION },
  [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: { card: EMAIL_CARD.ORGANIZATION },
};

const isCategoryKey = (key: string): key is NotificationCategoryKey => Object.hasOwn(EMAIL_LAYOUT, key);

/**
 * A template's layout. **A template no category names — the reset's first-password wording — takes the plain
 * anatomy**, which is what a link notice needs; its words still carry every part the plain anatomy asks.
 */
export const layoutOf = (templateKey: string): EmailLayout => (isCategoryKey(templateKey) ? EMAIL_LAYOUT[templateKey] : PLAIN);
