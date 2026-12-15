import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { SOURCE_LOCALE } from '@easyesg/i18n';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import {
  NOTICE_APPLICATION,
  NOTIFICATION_DELIVERY,
  type NotificationDeliveryPort,
} from '@api/contracts/notification-delivery.port';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { SUPPORT_ATTACHMENT_LINK_LIFETIME_MS, SUPPORT_REQUEST_RECEIVED } from '../constants/support.constants';
import { supportMailFiles } from '../domain/support-mail-files';
import { supportMailParams } from '../domain/support-mail-params';
import { requestIdOf } from '../domain/support-job-payload';
import { ATTACHMENT_LINKS, type AttachmentLinks } from '../interfaces/attachment-links.interface';
import { SUPPORT_CHANNEL_READER, type SupportChannelReader } from '../interfaces/support-channel-reader.interface';
import { SUPPORT_REQUEST_STORE, type SupportRequestStore } from '../interfaces/support-request-store.interface';

/**
 * Delivers a support request to the support address (task 77; FR-212 behaviour 3; `architecture.md` §12.5.6's task-77
 * row (1), (8)), on the worker, from the outbox row the request was recorded with — the admin invitation's shape: a
 * platform notice handed to `NOTIFICATION_DELIVERY`, recorded under the reserved organization, its recipient an address.
 *
 * **Romanian, always**: the address is the platform's own support mailbox, which holds no language to resolve, so the
 * source locale is the one true answer. **Its Reply-To is the reader's address**, so support answers by replying. **Its
 * button opens the console**, the support team's application: the request itself is in the message.
 *
 * **The address is read when the mail is sent**, so an edit published between the request and its mail takes effect;
 * with none readable the job fails and retries, rather than mailing nowhere. A request purged before its mail went —
 * a queue stalled for 24 months — is skipped, not fatal.
 *
 * **A member's files** (task 237; §12.5.6's task-237 row (3)) are named in it, each clean one linked by an address
 * signed for that file and seven days from now — signed afresh on a retry, and never kept on the notice's record.
 */
@Injectable()
@HandlesJob(SUPPORT_REQUEST_RECEIVED)
export class SupportRequestEmailHandler implements JobHandler {
  private readonly logger = new Logger(SupportRequestEmailHandler.name);

  constructor(
    @Inject(SUPPORT_REQUEST_STORE) private readonly store: SupportRequestStore,
    @Inject(SUPPORT_CHANNEL_READER) private readonly channel: SupportChannelReader,
    @Inject(NOTIFICATION_DELIVERY) private readonly delivery: NotificationDeliveryPort,
    @Inject(ATTACHMENT_LINKS) private readonly links: AttachmentLinks,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const request = await this.store.read({ id: requestIdOf(payload, SUPPORT_REQUEST_RECEIVED) });
    if (request === null) {
      this.logger.warn(`${context.jobId}: the support request was purged before its mail went; nothing was sent`);
      return;
    }
    const channel = this.channel.inForce();
    if (channel === null) throw new Error('No support address is in force; the request is mailed once one is');

    await this.delivery.deliver({
      issuanceKey: context.jobId,
      occurredAtMicros: occurredAtMicrosOf(payload, SUPPORT_REQUEST_RECEIVED),
      categoryKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST,
      recipient: { address: channel.address, locale: SOURCE_LOCALE },
      replyTo: request.sender.email,
      application: NOTICE_APPLICATION.CONSOLE,
      deepLink: '/',
      linkPath: '/',
      // One set of values for both mails, so the sender's copy says what support was shown (task 236).
      params: supportMailParams(request),
      secretParams: { files: supportMailFiles({ attachments: request.attachments, linkOf: this.linkOf() }) },
    });
  }

  /** A file's address on the web, which forwards to the api's (row (3)): the link works seven days from now. */
  private linkOf(): (attachmentId: string) => string {
    const origin = this.config.get('web', { infer: true }).publicUrl;
    const expiresAt = this.now().getTime() + SUPPORT_ATTACHMENT_LINK_LIFETIME_MS;
    return (attachmentId) => `${origin}/mail/attachment/${this.links.sign({ attachmentId, expiresAt })}`;
  }
}
