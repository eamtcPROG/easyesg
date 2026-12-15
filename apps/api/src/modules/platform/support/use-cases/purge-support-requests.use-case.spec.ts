import { PurgeSupportRequests } from './purge-support-requests.use-case';

/** Task 237 (§12.5.6's task-237 row (7)): a request's files go with it, their bytes before the rows that name them. */
describe('PurgeSupportRequests — files (task 237)', () => {
  it('deletes the stored files of the requests it purges before purging them, counted from the same moment', async () => {
    const order: string[] = [];
    const asOf = new Date('2026-12-02T02:00:00Z');
    const use = new PurgeSupportRequests(
      {
        storedAttachmentsOlderThan: (window) => {
          order.push(`list ${window.asOf.toISOString()} ${window.months}`);
          return Promise.resolve(['a', 'b']);
        },
        purgeOlderThan: (window) => {
          order.push(`purge ${window.asOf.toISOString()} ${window.months}`);
          return Promise.resolve(2);
        },
      },
      { remove: ({ key }) => Promise.resolve(void order.push(`remove ${key}`)) },
    );
    expect(await use.execute({ asOf })).toBe(2);
    expect(order).toEqual([
      'list 2026-12-02T02:00:00.000Z 24',
      'remove support-attachments/a',
      'remove support-attachments/b',
      'purge 2026-12-02T02:00:00.000Z 24',
    ]);
  });

  it('purges no row while a file cannot be removed, so the next night tries again', async () => {
    let purged = false;
    const use = new PurgeSupportRequests(
      {
        storedAttachmentsOlderThan: () => Promise.resolve(['a']),
        purgeOlderThan: () => Promise.resolve(void (purged = true)).then(() => 1),
      },
      { remove: () => Promise.reject(new Error('storage down')) },
    );
    await expect(use.execute({ asOf: new Date() })).rejects.toThrow('storage down');
    expect(purged).toBe(false);
  });
});
