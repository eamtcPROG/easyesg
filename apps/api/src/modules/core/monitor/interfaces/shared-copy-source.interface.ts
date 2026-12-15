import type { SharedReportSource } from '../models/shared-copy.model';

/**
 * The client's half of the shared-figures copy (task 249; FR-229), on the worker **bound to the client**: one report's
 * numeric figures, filed mark and roll-up, read through the client's own policies — or nothing, where the report is no
 * longer the client's to read.
 */
export interface SharedCopySource {
  read(input: { readonly reportId: string }): Promise<SharedReportSource | null>;
}

export const SHARED_COPY_SOURCE = Symbol('SHARED_COPY_SOURCE');
