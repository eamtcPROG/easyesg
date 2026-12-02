import { SUPPORT_REQUEST_TITLE_MAX, requestTitle } from './request-title';

describe('requestTitle', () => {
  it('is the first line of the question', () => {
    expect(requestTitle('Invoice needs our new IDNO\nWe changed it in March.')).toBe('Invoice needs our new IDNO');
  });

  it('skips blank leading lines and makes its spaces one', () => {
    expect(requestTitle('\r\n   \n  Reopening   the 2025\tperiod  \nmore')).toBe('Reopening the 2025 period');
  });

  it('keeps a line of exactly the limit whole', () => {
    const line = 'a'.repeat(SUPPORT_REQUEST_TITLE_MAX);
    expect(requestTitle(line)).toBe(line);
  });

  it('cuts a longer line at the limit with an ellipsis', () => {
    const title = requestTitle(`${'word '.repeat(30)}end`);
    expect([...title]).toHaveLength(SUPPORT_REQUEST_TITLE_MAX);
    expect(title.endsWith('…')).toBe(true);
    expect(title).not.toContain(' …');
  });

  it('counts characters, so a cut never splits one', () => {
    const title = requestTitle('🌿'.repeat(SUPPORT_REQUEST_TITLE_MAX + 5));
    expect([...title]).toEqual([...'🌿'.repeat(SUPPORT_REQUEST_TITLE_MAX - 1), '…']);
  });
});
