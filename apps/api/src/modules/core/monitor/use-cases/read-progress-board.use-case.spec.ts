import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { COMPLETION_STATUS } from '@api/modules/core/validation/models/roll-up.model';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { PROGRESS_STATE } from '../models/portfolio.model';
import { SHARED_REPORT_STATE } from '../models/shared-copy.model';
import { aReportRequest } from '../testing/monitor.fakes';
import { FakePortfolioReads, listingOf } from '../testing/portfolio.fakes';
import { ReadProgressBoard } from './read-progress-board.use-case';

const NOW = new Date('2027-01-15T10:00:00.000Z');
const named = { reportId: 'report-a', scope: REPORT_SCOPE.BASIC, namedAt: NOW };
const requests = () => [
  aReportRequest({ id: 'a', clientOrganizationId: 'client-a', named }),
  aReportRequest({ id: 'b', clientOrganizationId: 'client-b' }),
  aReportRequest({ id: 'w', clientOrganizationId: 'client-w', withdrawnAt: NOW }),
];
const reads = () =>
  new FakePortfolioReads(
    new Map([
      ['a', { state: SHARED_REPORT_STATE.DRAFT, completionStatus: COMPLETION_STATUS.IN_PROGRESS, completionPercent: 60, filedOn: null }],
    ]),
  );
const administrator = { accountId: 'admin', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };
const officer = { accountId: 'officer', role: MEMBERSHIP_ROLE.VIEWER };

describe('ReadProgressBoard (task 250.1; FR-223)', () => {
  it('places each open request from its progress row and counts the states', async () => {
    const board = await new ReadProgressBoard(listingOf({ requests: requests(), now: NOW }), reads(), () => NOW).execute(administrator);
    expect(board.entries.map((entry) => [entry.request.id, entry.state, entry.completionPercent])).toEqual([
      ['a', PROGRESS_STATE.IN_PROGRESS, 60],
      ['b', PROGRESS_STATE.AWAITING_ANSWER, null],
    ]);
    expect(board.counts).toMatchObject({ in_progress: 1, awaiting_answer: 1, filed: 0 });
  });

  it('cuts an officer’s board and its counts to their assigned clients (AC-3)', async () => {
    const listing = listingOf({ requests: requests(), limits: new Map([['officer', ['client-b']]]), now: NOW });
    const board = await new ReadProgressBoard(listing, reads(), () => NOW).execute(officer);
    expect(board.entries.map((entry) => entry.request.id)).toEqual(['b']);
    expect(board.counts).toMatchObject({ in_progress: 0, awaiting_answer: 1 });
  });
});
