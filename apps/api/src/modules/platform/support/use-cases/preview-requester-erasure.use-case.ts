import { erasurePlan } from '../domain/requester-erasure';
import { SupportRequestNotFoundError } from '../errors/support.errors';
import type { DataSubjectRequestStore } from '../interfaces/data-subject-request-store.interface';
import type { RequesterHoldingsRead, RequesterHoldingsReader } from '../interfaces/requester-holdings.interface';
import { DATA_SUBJECT_REQUEST_KIND } from '../models/data-subject-request.model';
import type { RequesterErasurePreview } from '../models/requester-erasure.model';

/**
 * What erasing a ticket's sender would do, before it is confirmed (task 197; FR-207; `architecture.md` §12.5.6's
 * task-197 row): what goes, what is kept, the organizations that hold it back by name, and whether the address was ever
 * confirmed. It reads facts and changes nothing.
 */
export class PreviewRequesterErasure {
  constructor(
    private readonly holdings: RequesterHoldingsReader,
    private readonly store: Pick<DataSubjectRequestStore, 'run'>,
  ) {}

  async execute(query: RequesterHoldingsRead): Promise<RequesterErasurePreview> {
    const held = await this.holdings.read(query);
    if (held === null) throw new SupportRequestNotFoundError();
    const standing = await this.store.run((store) =>
      store.standing({ reference: query.reference, kind: DATA_SUBJECT_REQUEST_KIND.ERASURE }),
    );
    return {
      ...erasurePlan(held),
      reference: query.reference,
      sentSignedIn: held.sentSignedIn,
      hasAccount: held.hasAccount,
      recorded: standing !== null,
    };
  }
}
