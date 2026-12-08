import { COMPLETION_STATUS } from '@api/modules/core/validation/models/roll-up.model';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { PROGRESS_STATE } from '../models/portfolio.model';
import { SHARED_REPORT_STATE, type SharedReport } from '../models/shared-copy.model';
import { aReportRequest } from '../testing/monitor.fakes';
import { progressBoard, progressOf } from './progress-board';

const zone = 'Europe/Chisinau';
// 30 April 2027 in Chișinău is the due date the fake request carries; 22:30Z on the 30th is already 1 May there.
const onDueDay = new Date('2027-04-30T12:00:00.000Z');
const dayAfterInChisinau = new Date('2027-04-30T22:30:00.000Z');
const named = { reportId: 'report-1', scope: REPORT_SCOPE.BASIC, namedAt: new Date('2027-01-10T09:00:00.000Z') };
const draft = (overrides: Partial<SharedReport> = {}): SharedReport => ({
  state: SHARED_REPORT_STATE.DRAFT,
  completionStatus: COMPLETION_STATUS.IN_PROGRESS,
  completionPercent: 42,
  filedOn: null,
  ...overrides,
});
const filed: SharedReport = {
  state: SHARED_REPORT_STATE.FILED,
  completionStatus: COMPLETION_STATUS.COMPLETE,
  completionPercent: 100,
  filedOn: { date: '2027-04-20', timezone: zone },
};

describe('progressOf (FR-223; the task-250 row (2))', () => {
  it('reads awaiting answer while no report is named, with no percentage', () => {
    const entry = progressOf({ request: aReportRequest(), shared: null, now: onDueDay });
    expect(entry).toMatchObject({ state: PROGRESS_STATE.AWAITING_ANSWER, completionPercent: null, figuresFrom: null });
  });

  it('reads a draft in progress with its percentage marked as from a draft, not absent until filed (AC-2)', () => {
    const entry = progressOf({ request: aReportRequest({ named }), shared: draft(), now: onDueDay });
    expect(entry).toMatchObject({ state: PROGRESS_STATE.IN_PROGRESS, completionPercent: 42, figuresFrom: SHARED_REPORT_STATE.DRAFT });
  });

  it('reads a complete draft as in progress, since it is not in', () => {
    const shared = draft({ completionStatus: COMPLETION_STATUS.COMPLETE, completionPercent: 100 });
    expect(progressOf({ request: aReportRequest({ named }), shared, now: onDueDay }).state).toBe(PROGRESS_STATE.IN_PROGRESS);
  });

  it('reads not started for a report never validated, and for a naming the worker has not copied yet', () => {
    const never = draft({ completionStatus: COMPLETION_STATUS.NOT_STARTED, completionPercent: null });
    expect(progressOf({ request: aReportRequest({ named }), shared: never, now: onDueDay })).toMatchObject({
      state: PROGRESS_STATE.NOT_STARTED,
      figuresFrom: null,
    });
    expect(progressOf({ request: aReportRequest({ named }), shared: null, now: onDueDay }).state).toBe(PROGRESS_STATE.NOT_STARTED);
  });

  it('reads filed from the progress row, with the filed date, past its due date too', () => {
    const entry = progressOf({ request: aReportRequest({ named }), shared: filed, now: dayAfterInChisinau });
    expect(entry).toMatchObject({
      state: PROGRESS_STATE.FILED,
      figuresFrom: SHARED_REPORT_STATE.FILED,
      filedOn: { date: '2027-04-20', timezone: zone },
    });
  });

  it('is not overdue on its due day, and is overdue from the next day in Chișinău, answered or not (OQ-12)', () => {
    expect(progressOf({ request: aReportRequest({ named }), shared: draft(), now: onDueDay }).state).toBe(PROGRESS_STATE.IN_PROGRESS);
    const late = progressOf({ request: aReportRequest({ named }), shared: draft(), now: dayAfterInChisinau });
    expect(late).toMatchObject({ state: PROGRESS_STATE.OVERDUE, completionPercent: 42, figuresFrom: SHARED_REPORT_STATE.DRAFT });
    expect(progressOf({ request: aReportRequest(), shared: null, now: dayAfterInChisinau }).state).toBe(PROGRESS_STATE.OVERDUE);
  });

  it('ignores a copy left behind a request no longer naming a report', () => {
    expect(progressOf({ request: aReportRequest(), shared: filed, now: onDueDay })).toMatchObject({
      state: PROGRESS_STATE.AWAITING_ANSWER,
      completionPercent: null,
      filedOn: null,
    });
  });
});

describe('progressBoard', () => {
  it('counts every state, those with no entry at zero', () => {
    const entries = [
      progressOf({ request: aReportRequest({ id: 'a' }), shared: null, now: onDueDay }),
      progressOf({ request: aReportRequest({ id: 'b', named }), shared: draft(), now: onDueDay }),
      progressOf({ request: aReportRequest({ id: 'c', named }), shared: draft(), now: onDueDay }),
    ];
    expect(progressBoard(entries).counts).toEqual({
      awaiting_answer: 1,
      not_started: 0,
      in_progress: 2,
      filed: 0,
      overdue: 0,
    });
  });
});
