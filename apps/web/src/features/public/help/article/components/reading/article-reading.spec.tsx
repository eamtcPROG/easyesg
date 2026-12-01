import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countReadingAction } from '../../actions/actions';
import { ArticleReading } from './article-reading';

/**
 * S-33's reading (task 230; `architecture.md` §12.5.6's task-230 row (2)): posted from the browser once mounted, once per
 * article — strict mode's second effect included — and again for the next article *Read next* opens under the same
 * island. A server render mounts nothing, which is why a prefetch counts nothing; that half is the browser suite's.
 */
vi.mock('../../actions/actions', () => ({ countReadingAction: vi.fn() }));

const count = vi.mocked(countReadingAction);

afterEach(() => vi.clearAllMocks());

describe('ArticleReading (task 230)', () => {
  it('posts one reading once mounted, strict mode’s second effect included, and draws nothing', () => {
    const { container } = render(
      <StrictMode>
        <ArticleReading articleKey="energy" />
      </StrictMode>,
    );
    expect(count.mock.calls).toEqual([[{ articleKey: 'energy' }]]);
    expect(container).toBeEmptyDOMElement();
  });

  it('posts again for another article, and not for a re-render of the same one', () => {
    const { rerender } = render(<ArticleReading articleKey="energy" />);
    rerender(<ArticleReading articleKey="energy" />);
    rerender(<ArticleReading articleKey="roles" />);
    expect(count.mock.calls).toEqual([[{ articleKey: 'energy' }], [{ articleKey: 'roles' }]]);
  });
});
