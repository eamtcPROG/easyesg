import type { ObjectRemoval } from '@api/contracts/object-storage.port';
import { SUPPORT_REQUEST_KEPT_MONTHS } from '../constants/support.constants';
import { supportAttachmentKey } from '../domain/support-attachment-key';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';

/**
 * The night's purge of support requests (task 77; FR-212 behaviour 6; §12.5.7): every request sent more than 24
 * calendar months before the moment the night's slot opened, deleted. **Counted from that moment**, which the handler
 * reads from the job's row, so a purge retried hours later deletes what that night's would have and no more —
 * `PurgeCookieChoices`' shape.
 *
 * **Its files go with it** (task 237; §12.5.6's task-237 row (7)): the objects first, then the rows, whose cascade
 * takes the files' — so a removal that fails leaves every row in place for the retry, and never an object no row names.
 */
export class PurgeSupportRequests {
  constructor(
    private readonly store: Pick<SupportRequestStore, 'purgeOlderThan' | 'storedAttachmentsOlderThan'>,
    private readonly files: ObjectRemoval,
  ) {}

  async execute(command: { readonly asOf: Date }): Promise<number> {
    const window = { asOf: command.asOf, months: SUPPORT_REQUEST_KEPT_MONTHS };
    for (const attachmentId of await this.store.storedAttachmentsOlderThan(window)) {
      await this.files.remove({ key: supportAttachmentKey(attachmentId) });
    }
    return this.store.purgeOlderThan(window);
  }
}
