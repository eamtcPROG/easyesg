import { Logger } from '@nestjs/common';
import { ForgetErasedJobsHandler } from './forget-erased-jobs.handler';

const JOB = { jobId: 'support.requester_erased/1', jobName: 'support.requester_erased' } as never;

const handlerOver = () => {
  const forgotten: (readonly string[])[] = [];
  const handler = new ForgetErasedJobsHandler({
    forget: ({ jobIds }) => {
      forgotten.push(jobIds);
      return Promise.resolve();
    },
  });
  return { handler, forgotten };
};

describe('ForgetErasedJobsHandler (task 197)', () => {
  beforeAll(() => jest.spyOn(Logger.prototype, 'log').mockImplementation());
  afterAll(() => jest.restoreAllMocks());

  it('forgets the jobs the erasure named', async () => {
    const { handler, forgotten } = handlerOver();
    await handler.handle({ jobIds: ['identity.password_reset.requested/1'] }, JOB);
    expect(forgotten).toEqual([['identity.password_reset.requested/1']]);
  });

  it.each([[{}], [{ jobIds: 'one' }], [{ jobIds: [1] }]])('fails visibly on a malformed row: %j', async (payload) => {
    const { handler, forgotten } = handlerOver();
    await expect(handler.handle(payload, JOB)).rejects.toThrow('jobIds');
    expect(forgotten).toEqual([]);
  });
});
