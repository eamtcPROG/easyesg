import {
  NO_LAST_DAY,
  RELATIONSHIP_LAST_DAY,
  RELATIONSHIP_NOTICE,
  RELATIONSHIP_NOTICE_SIDE,
  type RelationshipNoticeParams,
  type RelationshipNoticeSide,
} from '@api/contracts/advisor-relationship-notice';
import { NOTIFICATION_CATEGORY, type NotificationPort } from '@api/contracts/notification.port';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import { SIDES_OF_NOTICE } from '../domain/relationship-notice';
import type { RelationshipChange } from '../interfaces/relationship-announcements.interface';
import type { RelationshipNoticeParties, RelationshipNoticeParty } from '../interfaces/relationship-notice-parties.interface';

/**
 * Where each side's notice opens (S-26's destinations, UX-63): the client's S-16 *Advisors* view, which lists the firm —
 * a request with its review dialogue open, at the address S-16 gives it, and a grant about to run out on the firm's own
 * page, where its last day is changed (task 289) — and the firm's S-40.
 */
const LINK_OF_SIDE: Readonly<Record<RelationshipNoticeSide, string>> = {
  [RELATIONSHIP_NOTICE_SIDE.CLIENT]: '/organization/users/advisors',
  [RELATIONSHIP_NOTICE_SIDE.FIRM]: '/clients',
};

const linkOf = (input: { readonly side: RelationshipNoticeSide; readonly change: RelationshipChange }): string => {
  const link = LINK_OF_SIDE[input.side];
  if (input.side === RELATIONSHIP_NOTICE_SIDE.FIRM) return link;
  const relationship = encodeURIComponent(input.change.relationshipId);
  if (input.change.notice === RELATIONSHIP_NOTICE.REQUESTED) return `${link}?panel=review&relationship=${relationship}`;
  if (input.change.notice === RELATIONSHIP_NOTICE.EXPIRING) return `${link}/${relationship}`;
  return link;
};

export interface NotifyRelationshipChangeCommand {
  readonly change: RelationshipChange;
  /**
   * What makes this change its own notice (FR-167's key): its outbox row's key, which names the relationship and, for
   * the night's notices, the last day and the lead time. A retry carries the same, and folds into the notice it opened
   * rather than telling anyone twice.
   */
  readonly occurrence: string;
}

/**
 * UC-211 and UC-210 step 2 — tells each side of a relationship what changed (task 121.1; FR-203; 182/154), on the
 * worker. **Each side is read bound to itself and told bound to itself** (`TENANT_WORK`), one organization at a time:
 * the firm's administrators are not readable from the client and the client's not from the firm (D-15), and a notice
 * belongs to the organization whose people it reaches, so each opens in that organization's centre.
 *
 * Both names are read first, since every notice names the other side to its reader. **A side that is gone, or that
 * has no administrator, is told nothing**; the category is transactional, so whoever it does reach cannot have switched
 * it off (UC-168).
 */
export class NotifyRelationshipChange {
  constructor(
    private readonly tenantWork: TenantWork,
    private readonly parties: RelationshipNoticeParties,
    private readonly notifications: NotificationPort,
  ) {}

  async execute(command: NotifyRelationshipChangeCommand): Promise<void> {
    const { change } = command;
    const organizationOf: Readonly<Record<RelationshipNoticeSide, string>> = {
      [RELATIONSHIP_NOTICE_SIDE.CLIENT]: change.clientOrganizationId,
      [RELATIONSHIP_NOTICE_SIDE.FIRM]: change.firmOrganizationId,
    };
    const firm = await this.read(organizationOf[RELATIONSHIP_NOTICE_SIDE.FIRM]);
    const client = await this.read(organizationOf[RELATIONSHIP_NOTICE_SIDE.CLIENT]);
    if (firm === null || client === null) return;
    const partyOf: Readonly<Record<RelationshipNoticeSide, RelationshipNoticeParty>> = {
      [RELATIONSHIP_NOTICE_SIDE.CLIENT]: client,
      [RELATIONSHIP_NOTICE_SIDE.FIRM]: firm,
    };

    for (const side of SIDES_OF_NOTICE[change.notice]) {
      const recipients = partyOf[side].administrators;
      if (recipients.length === 0) continue;
      const organizationId = organizationOf[side];
      const params: RelationshipNoticeParams = {
        notice: change.notice,
        side,
        firmName: firm.name,
        clientName: client.name,
        hasLastDay: change.expiresOn === null ? RELATIONSHIP_LAST_DAY.NO : RELATIONSHIP_LAST_DAY.YES,
        // The last day is a legal date (NFR-34), written in each reader's language at render — never an instant.
        lastDay: change.expiresOn === null ? NO_LAST_DAY : { calendarDate: change.expiresOn.date },
        daysRemaining: change.daysRemaining,
      };
      await this.tenantWork.inOrganization({ organizationId }, () =>
        this.notifications.raise({
          categoryKey: NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP,
          organizationId,
          recipientUserIds: [...recipients],
          subjectRef: `advisor-relationship/${change.relationshipId}/${change.notice}/${command.occurrence}`,
          deepLink: linkOf({ side, change }),
          params,
        }),
      );
    }
  }

  private read(organizationId: string): Promise<RelationshipNoticeParty | null> {
    return this.tenantWork.inOrganization({ organizationId }, () => this.parties.bound());
  }
}
