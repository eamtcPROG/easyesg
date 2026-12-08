import type { NotifyMonitoringChange } from '../use-cases/notify-monitoring-change.use-case';
import { MonitoringChangedHandler } from './monitoring-changed.handler';

/** The adapter over `NotifyMonitoringChange` (task 251.1). */
describe('MonitoringChangedHandler (task 251.1)', () => {
  const request = {
    requestId: 'req-1',
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-05-31', timezone: 'Europe/Chisinau' },
    namedReportId: null,
  };
  const payload = {
    notice: 'requested',
    relationshipId: 'rel-1',
    monitorOrganizationId: 'monitor-1',
    clientOrganizationId: 'client-1',
    request,
    actorAccountId: null,
    note: null,
    organizationId: 'client-1',
    occurredAtMicros: 1,
  };
  const context = { jobId: 'outbox-row-7', jobName: 'monitor.monitoring_changed', attempt: 1, attempts: 11 };

  const build = () => {
    const execute = jest.fn().mockResolvedValue(undefined);
    return { handler: new MonitoringChangedHandler({ execute } as unknown as NotifyMonitoringChange), execute };
  };

  it('hands on the change, the job’s key as its occurrence', async () => {
    const { handler, execute } = build();
    await handler.handle(payload, context);
    expect(execute).toHaveBeenCalledWith({
      change: {
        notice: 'requested',
        relationshipId: 'rel-1',
        monitorOrganizationId: 'monitor-1',
        clientOrganizationId: 'client-1',
        request,
        actorAccountId: null,
        note: null,
        daysRemaining: null,
      },
      occurrence: 'outbox-row-7',
    });
  });

  it('admits a change of the relationship, which names no request, and a reminder’s actor and note', async () => {
    const { handler, execute } = build();
    await handler.handle({ ...payload, notice: 'granted', request: null }, context);
    await handler.handle({ ...payload, notice: 'reminder', actorAccountId: 'officer', note: 'Vă rugăm.' }, context);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('hands on an expiring notice’s days left, and reads a row written without them as none', async () => {
    const { handler, execute } = build();
    await handler.handle({ ...payload, notice: 'expiring', request: null, daysRemaining: 14 }, context);
    expect(execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ change: expect.objectContaining({ notice: 'expiring', daysRemaining: 14 }) as unknown }),
    );
  });

  it.each([
    ['an unknown notice', { ...payload, notice: 'paused' }],
    ['no relationship', { ...payload, relationshipId: undefined }],
    ['no monitor', { ...payload, monitorOrganizationId: '' }],
    ['no client', { ...payload, clientOrganizationId: null }],
    ['no request at all', { ...payload, request: undefined }],
    ['a request with no id', { ...payload, request: { ...request, requestId: 3 } }],
    ['a year that is not whole', { ...payload, request: { ...request, fiscalYear: 2026.5 } }],
    ['an unknown scope', { ...payload, request: { ...request, scope: 'full' } }],
    ['a due date that is no day', { ...payload, request: { ...request, dueDate: { date: '2027-02-30', timezone: 'Europe/Chisinau' } } }],
    ['a note that is no text', { ...payload, note: 5 }],
    ['days left that are not whole', { ...payload, daysRemaining: 1.5 }],
    ['days left that are no number', { ...payload, daysRemaining: '14' }],
  ])('refuses a payload with %s', async (_, malformed) => {
    const { handler, execute } = build();
    await expect(handler.handle(malformed, context)).rejects.toThrow('monitor.monitoring_changed payload');
    expect(execute).not.toHaveBeenCalled();
  });
});
