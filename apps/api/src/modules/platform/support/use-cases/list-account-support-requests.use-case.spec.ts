import { SUPPORT_REQUEST_STATUS } from '../models/support-request-status.model';
import { ACCOUNT_SUPPORT_REQUESTS_LISTED, ListAccountSupportRequests } from './list-account-support-requests.use-case';

describe('a member’s earlier requests (task 239)', () => {
  it('asks for the account’s latest fifty and titles each by its question’s first line', async () => {
    const asked: unknown[] = [];
    const changedAt = new Date('2026-12-01T14:40:00Z');
    const store = {
      ofAccount: (query: unknown) => {
        asked.push(query);
        return Promise.resolve({
          total: 3,
          requests: [
            { reference: 'SR-000003', question: 'Invoice needs our new IDNO\nIt changed.', status: SUPPORT_REQUEST_STATUS.OPEN, changedAt },
          ],
        });
      },
    };

    const listed = await new ListAccountSupportRequests(store).execute({ accountId: 'acc' });

    expect(asked).toEqual([{ accountId: 'acc', limit: ACCOUNT_SUPPORT_REQUESTS_LISTED }]);
    expect(listed).toEqual({
      total: 3,
      requests: [{ reference: 'SR-000003', title: 'Invoice needs our new IDNO', status: 'open', changedAt }],
    });
  });
});
