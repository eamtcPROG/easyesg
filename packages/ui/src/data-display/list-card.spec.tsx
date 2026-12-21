import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '../feedback/empty-state';
import { ListCard, ListCardMessage } from './list-card';
import { ListToolbar } from './list-toolbar';
import { RowActions } from './row-actions';
import styles from './row-actions.module.css';

describe('ListCard', () => {
  it('keeps the toolbar over an emptied list, so the filter that emptied it can be undone', () => {
    render(
      <ListCard toolbar={<ListToolbar filters={<button type="button">All states</button>} />}>
        <ListCardMessage>
          <EmptyState title="No report matches" action={null}>
            Change the filter.
          </EmptyState>
        </ListCardMessage>
      </ListCard>,
    );
    expect(screen.getByRole('button', { name: 'All states' })).toBeInTheDocument();
    expect(screen.getByText('No report matches')).toBeInTheDocument();
  });
});

describe('ListToolbar', () => {
  it('is not drawn when it holds nothing', () => {
    const { container } = render(<ListToolbar />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('RowActions', () => {
  it('keeps the menu’s slot in a row that has none, so every row’s control ends at one edge', () => {
    const { container } = render(
      <RowActions>
        <button type="button">Open</button>
      </RowActions>,
    );
    expect(container.querySelector(`.${styles.menu}`)).toBeEmptyDOMElement();
  });
});
