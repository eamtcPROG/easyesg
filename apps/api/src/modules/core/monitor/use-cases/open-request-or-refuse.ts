import { ReportRequestNotFoundError } from '../errors/monitor.errors';
import { isOpenRequest } from '../domain/request-listing';
import type { ReportRequest } from '../models/report-request.model';

/**
 * The request an act reads first, as its store locked it (task 247.1): open today — else *not found*, a withdrawn request or one
 * whose relationship left active being neither side's to act on (`architecture.md` §12.5.6's task-247 row (c)) — and,
 * where the side is the monitor's, within the actor's reach.
 */
export const openRequestOrRefuse = (input: {
  readonly request: ReportRequest | null;
  readonly now: Date;
  readonly admits?: (request: ReportRequest) => boolean;
}): ReportRequest => {
  const { request } = input;
  if (request === null || !isOpenRequest({ request, now: input.now }) || !(input.admits?.(request) ?? true)) {
    throw new ReportRequestNotFoundError();
  }
  return request;
};
