import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RetriesWith } from '@api/infrastructure/queue/retries-with';
import { SUPPORT_ATTACHMENTS_RECEIVED, SUPPORT_ATTACHMENT_SCAN_RETRY } from '../constants/support.constants';
import { requestIdOf } from '../domain/support-job-payload';
import { ATTACHMENT_VERDICT } from '../models/support-attachment.model';
import { ScanSupportAttachments } from '../use-cases/scan-support-attachments.use-case';

/**
 * A member's files scanned before either mail goes (task 237; FR-212 behaviour 13; `architecture.md` §12.5.6's task-237
 * row (1), (6)), on the worker, from the outbox row the request was recorded with. **Its own retry** — six attempts,
 * about half an hour — after which a file the scanner still cannot judge is marked not checked and the mails go.
 *
 * Says at `warn` what the scanner found, by its signature's name and the file's id, never the file's name: the log is
 * read by operators, and a name is the reader's words.
 */
@Injectable()
@HandlesJob(SUPPORT_ATTACHMENTS_RECEIVED)
@RetriesWith(SUPPORT_ATTACHMENT_SCAN_RETRY)
export class ScanSupportAttachmentsHandler implements JobHandler {
  private readonly logger = new Logger(ScanSupportAttachmentsHandler.name);

  constructor(private readonly scan: ScanSupportAttachments) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const scanned = await this.scan.execute({
      requestId: requestIdOf(payload, SUPPORT_ATTACHMENTS_RECEIVED),
      lastAttempt: context.attempt >= context.attempts,
    });
    if (scanned === null) {
      this.logger.warn(`${context.jobId}: the support request was purged before its files were scanned`);
      return;
    }
    for (const file of scanned) {
      if (file.verdict === ATTACHMENT_VERDICT.INFECTED) {
        this.logger.warn(`${context.jobId}: file ${file.attachmentId} refused — ${file.signature ?? 'unnamed signature'}`);
      } else if (file.verdict === ATTACHMENT_VERDICT.UNCHECKED) {
        this.logger.warn(`${context.jobId}: file ${file.attachmentId} not checked — the scanner could not be reached`);
      }
    }
  }
}
