import type { Clock } from '@api/contracts/clock.port';
import type { ClientReportRequestStore } from '../interfaces/client-report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { openRequestOrRefuse } from './open-request-or-refuse';

/**
 * UC-227's rule — the client un-names the report it named, which ends the sharing for it (FR-222 behaviour 4; task
 * 247.1). Un-naming a request that names none is no change, and answers the request as it stands.
 */
export class UnnameReport {
  constructor(
    private readonly store: ClientReportRequestStore,
    private readonly now: Clock,
  ) {}

  async execute(command: { readonly requestId: string }): Promise<ReportRequest> {
    const request = openRequestOrRefuse({ request: await this.store.lockClients({ id: command.requestId }), now: this.now() });
    if (request.named === null) return request;
    return this.store.unname({ id: request.id });
  }
}
