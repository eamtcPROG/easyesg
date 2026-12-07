import { Inject, Injectable } from '@nestjs/common';
import { toLocale } from '@easyesg/i18n';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import {
  NOTICE_APPLICATION,
  NOTIFICATION_DELIVERY,
  type NotificationDeliveryPort,
} from '@api/contracts/notification-delivery.port';
import { isUuid } from '@api/contracts/types/uuid';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { MONITOR_CLIENT_INVITED, type MonitorClientInvited } from '../constants/monitor.constants';

/** S-03, where the invited company registers before founding its organization. */
const REGISTRATION_PATH = '/register';

/**
 * Mails a monitor's invitation to register (task 245.1; FR-215 behaviour 3; `architecture.md` §12.5.6's task-245 row
 * (11)) — to the address, in the language the request was made in, by the organization invitation's road
 * (`InvitationEmailHandler`). The outbox row's key arrives as the job id, so a redelivered job finds its notice and
 * sends nothing twice.
 */
@Injectable()
@HandlesJob(MONITOR_CLIENT_INVITED)
export class ClientInvitationHandler implements JobHandler {
  constructor(@Inject(NOTIFICATION_DELIVERY) private readonly delivery: NotificationDeliveryPort) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const { event, organizationId } = readEvent(payload);

    await this.delivery.deliver({
      issuanceKey: context.jobId,
      occurredAtMicros: occurredAtMicrosOf(payload, MONITOR_CLIENT_INVITED),
      organizationId,
      categoryKey: NOTIFICATION_CATEGORY.MONITORING_CLIENT_INVITATION,
      recipient: { address: event.email, locale: toLocale(event.locale) },
      application: NOTICE_APPLICATION.WEB,
      deepLink: REGISTRATION_PATH,
      linkPath: REGISTRATION_PATH,
      params: { monitorName: event.monitorName, clientName: event.clientName },
    });
  }
}

/** The payload as the outbox wrote it, refused whole where a field is missing — a malformed job is a defect, not mail. */
function readEvent(payload: Record<string, unknown>): {
  readonly event: MonitorClientInvited;
  readonly organizationId: string;
} {
  const { relationshipId, monitorName, clientName, email, locale, organizationId } = payload;
  if (
    typeof relationshipId !== 'string' ||
    typeof monitorName !== 'string' ||
    typeof clientName !== 'string' ||
    typeof email !== 'string' ||
    typeof locale !== 'string' ||
    !isUuid(organizationId)
  ) {
    throw new Error(`${MONITOR_CLIENT_INVITED} payload is missing a required field.`);
  }
  return { event: { relationshipId, monitorName, clientName, email, locale }, organizationId };
}
