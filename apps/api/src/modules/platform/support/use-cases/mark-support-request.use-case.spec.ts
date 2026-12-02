import { SupportRequestNotFoundError, SupportRequestStatusUnchangedError } from '../errors/support.errors';
import { MARK_OUTCOME, type MarkOutcome } from '../interfaces/support-request-store.interface';
import { SUPPORT_REQUEST_STATUS } from '../models/support-request-status.model';
import { MarkSupportRequest } from './mark-support-request.use-case';

const ID = '0192f000-0000-7000-8000-000000000039';

const storeAnswering = (outcome: MarkOutcome) => {
  const asked: unknown[] = [];
  return {
    asked,
    store: {
      mark: (command: unknown) => {
        asked.push(command);
        return Promise.resolve(outcome);
      },
    },
  };
};

describe('an operator’s mark on A-22 (task 239)', () => {
  it('passes the request and its status to the store', async () => {
    const { store, asked } = storeAnswering(MARK_OUTCOME.MARKED);
    await new MarkSupportRequest(store).execute({ id: ID, status: SUPPORT_REQUEST_STATUS.ANSWERED });
    expect(asked).toEqual([{ id: ID, status: 'answered' }]);
  });

  it('refuses a request no longer on record', async () => {
    const { store } = storeAnswering(MARK_OUTCOME.UNKNOWN);
    await expect(new MarkSupportRequest(store).execute({ id: ID, status: SUPPORT_REQUEST_STATUS.CLOSED })).rejects.toBeInstanceOf(
      SupportRequestNotFoundError,
    );
  });

  it('refuses a mark to the status the request has', async () => {
    const { store } = storeAnswering(MARK_OUTCOME.UNCHANGED);
    await expect(new MarkSupportRequest(store).execute({ id: ID, status: SUPPORT_REQUEST_STATUS.OPEN })).rejects.toBeInstanceOf(
      SupportRequestStatusUnchangedError,
    );
  });
});
