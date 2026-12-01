import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordSearchAction } from '../../actions/actions';
import { SearchRecording } from './search-recording';

/**
 * S-32's search, recorded (task 232; `architecture.md` §12.5.6's task-232 row (2)): posted from the browser once mounted,
 * once per search — strict mode's second effect included — and again for a new search under the same island. A server
 * render mounts nothing, which is why a prefetched chip records nothing; that half is the browser suite's.
 */
vi.mock('../../actions/actions', () => ({ recordSearchAction: vi.fn() }));

const record = vi.mocked(recordSearchAction);

afterEach(() => vi.clearAllMocks());

describe('SearchRecording (task 232)', () => {
  it('records the search once mounted, with its language and its count, and draws nothing', () => {
    const { container } = render(
      <StrictMode>
        <SearchRecording words="energie" locale="ro" matched={2} />
      </StrictMode>,
    );
    expect(record.mock.calls).toEqual([[{ words: 'energie', locale: 'ro', matched: 2 }]]);
    expect(container).toBeEmptyDOMElement();
  });

  it('records a new search, and not a re-render of the same one', () => {
    const { rerender } = render(<SearchRecording words="energie" locale="ro" matched={2} />);
    rerender(<SearchRecording words="energie" locale="ro" matched={2} />);
    rerender(<SearchRecording words="scope 2" locale="ro" matched={0} />);
    expect(record.mock.calls).toEqual([
      [{ words: 'energie', locale: 'ro', matched: 2 }],
      [{ words: 'scope 2', locale: 'ro', matched: 0 }],
    ]);
  });
});
