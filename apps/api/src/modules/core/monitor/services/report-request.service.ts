import { Injectable } from '@nestjs/common';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import { MONITOR_DAY_TIMEZONE } from '../constants/monitor.constants';
import type { RequestTerms } from '../interfaces/report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { AskForReport } from '../use-cases/ask-for-report.use-case';
import { ChangeReportRequest } from '../use-cases/change-report-request.use-case';
import { ListReportRequests } from '../use-cases/list-report-requests.use-case';
import { RemindLateClients, type RemindLateClientsCommand } from '../use-cases/remind-late-clients.use-case';
import type { MonitorActor } from '../use-cases/officer-reach';
import { WithdrawReportRequest, type WithdrawReportRequestCommand } from '../use-cases/withdraw-report-request.use-case';
import { isMembershipRole } from '@api/modules/identity/membership/models/membership.model';

/** The terms as the wire carries them: the due date a day, its zone Chișinău's (§12.5.6's task-247 row (3)). */
export interface WireTerms {
  readonly fiscalYear: number;
  readonly scope: RequestTerms['scope'];
  readonly dueDate: string;
}

const toTerms = (terms: WireTerms): RequestTerms => ({
  fiscalYear: terms.fiscalYear,
  scope: terms.scope,
  dueDate: { date: terms.dueDate, timezone: MONITOR_DAY_TIMEZONE },
});

const actor = (): MonitorActor => {
  const context = requestContext();
  if (context?.actorId === undefined || !isMembershipRole(context.role)) {
    throw new Error('A report request reached its service without a resolved member.');
  }
  return { accountId: context.actorId, role: context.role };
};

/**
 * The monitor's report requests (FR-221; task 247.1): the list, the ask, the change and the withdrawal — and since task
 * 251.2 the reminder to late clients (FR-228). Who acts — the
 * reader and their role, whose limit bounds an officer — and the due date's zone are resolved here.
 */
@Injectable()
export class ReportRequestService {
  constructor(
    private readonly listRequests: ListReportRequests,
    private readonly askForReport: AskForReport,
    private readonly changeRequest: ChangeReportRequest,
    private readonly withdrawRequest: WithdrawReportRequest,
    private readonly remindLateClients: RemindLateClients,
  ) {}

  list(): Promise<readonly ReportRequest[]> {
    return this.listRequests.execute(actor());
  }

  ask(input: { readonly relationshipIds: readonly string[]; readonly terms: WireTerms }): Promise<readonly ReportRequest[]> {
    return this.askForReport.execute({ ...actor(), relationshipIds: input.relationshipIds, terms: toTerms(input.terms) });
  }

  change(input: { readonly requestId: string; readonly terms: WireTerms }): Promise<ReportRequest> {
    return this.changeRequest.execute({ ...actor(), requestId: input.requestId, terms: toTerms(input.terms) });
  }

  withdraw(input: Omit<WithdrawReportRequestCommand, keyof MonitorActor>): Promise<ReportRequest> {
    return this.withdrawRequest.execute({ ...actor(), ...input });
  }

  remind(input: Omit<RemindLateClientsCommand, keyof MonitorActor>): Promise<void> {
    return this.remindLateClients.execute({ ...actor(), ...input });
  }
}
