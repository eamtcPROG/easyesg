import type { NotifyRelationshipChange } from '../use-cases/notify-relationship-change.use-case';
import { RelationshipChangedHandler } from './relationship-changed.handler';

/** The adapter over `NotifyRelationshipChange` (task 121.1). */
describe('RelationshipChangedHandler (task 121.1)', () => {
  const payload = {
    relationshipId: 'relationship-1',
    firmOrganizationId: 'firm-1',
    clientOrganizationId: 'client-1',
    notice: 'expiring',
    expiresOn: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
    daysRemaining: 14,
    organizationId: 'client-1',
    occurredAtMicros: 1,
  };
  const context = { jobId: 'advisor.relationship_changed/relationship-1/expiring/2026-12-31/14', jobName: 'x', attempt: 1, attempts: 11 };

  const build = () => {
    const execute = jest.fn().mockResolvedValue(undefined);
    return { handler: new RelationshipChangedHandler({ execute } as unknown as NotifyRelationshipChange), execute };
  };

  it('hands on the change, the job’s key as its occurrence', async () => {
    const { handler, execute } = build();
    await handler.handle(payload, context);
    expect(execute).toHaveBeenCalledWith({
      change: {
        relationshipId: 'relationship-1',
        firmOrganizationId: 'firm-1',
        clientOrganizationId: 'client-1',
        notice: 'expiring',
        expiresOn: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
        daysRemaining: 14,
      },
      occurrence: context.jobId,
    });
  });

  it('admits a change with no last day', async () => {
    const { handler, execute } = build();
    await handler.handle({ ...payload, notice: 'requested', expiresOn: null, daysRemaining: 0 }, context);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no relationship', { ...payload, relationshipId: undefined }],
    ['no firm', { ...payload, firmOrganizationId: 7 }],
    ['no client', { ...payload, clientOrganizationId: null }],
    ['an unknown notice', { ...payload, notice: 'paused' }],
    ['a last day that is no day', { ...payload, expiresOn: { date: '2026-02-30', timezone: 'Europe/Chisinau' } }],
    ['a last day as text', { ...payload, expiresOn: '2026-12-31' }],
    ['negative days left', { ...payload, daysRemaining: -1 }],
    ['no days left', { ...payload, daysRemaining: undefined }],
    ['a fraction of a day left', { ...payload, daysRemaining: 1.5 }],
  ])('refuses a payload with %s', async (_, malformed) => {
    const { handler, execute } = build();
    await expect(handler.handle(malformed, context)).rejects.toThrow('advisor.relationship_changed payload');
    expect(execute).not.toHaveBeenCalled();
  });
});
