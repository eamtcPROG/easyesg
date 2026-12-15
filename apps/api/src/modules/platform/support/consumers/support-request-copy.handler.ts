import { Inject, Injectable, Logger } from '@nestjs/common';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import {
  NOTICE_APPLICATION,
  NOTIFICATION_DELIVERY,
  type NotificationDeliveryPort,
} from '@api/contracts/notification-delivery.port';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { SUPPORT_REQUEST_COPY } from '../constants/support.constants';
import { requestIdOf } from '../domain/support-job-payload';
import { supportMailFiles } from '../domain/support-mail-files';
import { supportMailParams } from '../domain/support-mail-params';
import { SUPPORT_CHANNEL_READER, type SupportChannelReader } from '../interfaces/support-channel-reader.interface';
import { SUPPORT_REQUEST_STORE, type SupportRequestStore } from '../interfaces/support-request-store.interface';

/** The help centre, which the copy's button opens — S-32, whose address carries no secret. */
const HELP_CENTRE_PATH = '/help';

/**
 * Mails the sender a copy of their request (task 236; FR-212 behaviour 3, AC-8; `architecture.md` §12.5.6's task-236
 * row (6)), on the worker, from its own outbox row — written with the request's, so a failure of one mail retries that
 * mail alone. **To the address the sender wrote from, in their reply language**, with the values support's mail is
 * written from, so the copy carries everything support was shown.
 *
 * **Its Reply-To is support's address, read when the copy is sent** — the address support's mail goes to at the same
 * moment — so a reply to the copy reaches support; with none readable the job fails and retries rather than offering a
 * reply that goes nowhere. **Its button opens the help centre**, the sender's application, a visitor's too.
 *
 * **A member's files** (task 237) are named with what became of each — sent, refused, not checked — and linked to
 * nobody: the sender holds them already.
 */
@Injectable()
@HandlesJob(SUPPORT_REQUEST_COPY)
export class SupportRequestCopyHandler implements JobHandler {
  private readonly logger = new Logger(SupportRequestCopyHandler.name);

  constructor(
    @Inject(SUPPORT_REQUEST_STORE) private readonly store: SupportRequestStore,
    @Inject(SUPPORT_CHANNEL_READER) private readonly channel: SupportChannelReader,
    @Inject(NOTIFICATION_DELIVERY) private readonly delivery: NotificationDeliveryPort,
  ) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const request = await this.store.read({ id: requestIdOf(payload, SUPPORT_REQUEST_COPY) });
    if (request === null) {
      this.logger.warn(`${context.jobId}: the support request was purged before its copy went; nothing was sent`);
      return;
    }
    const channel = this.channel.inForce();
    if (channel === null) throw new Error('No support address is in force; the copy is mailed once one is');

    await this.delivery.deliver({
      issuanceKey: context.jobId,
      occurredAtMicros: occurredAtMicrosOf(payload, SUPPORT_REQUEST_COPY),
      categoryKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY,
      recipient: { address: request.sender.email, locale: request.replyLocale },
      replyTo: channel.address,
      application: NOTICE_APPLICATION.WEB,
      deepLink: HELP_CENTRE_PATH,
      linkPath: HELP_CENTRE_PATH,
      params: { ...supportMailParams(request), files: supportMailFiles({ attachments: request.attachments }) },
    });
  }
}
