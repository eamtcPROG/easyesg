import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './empty-state';
import styles from './empty-state.module.css';

/** The empty state's two optional halves (task 291): a picture that says nothing aloud, and an action that may be absent. */
describe('EmptyState', () => {
  it('draws its icon for the eye alone', () => {
    render(
      <EmptyState icon={<svg data-testid="icon" />} title="No file yet" action={null}>
        Files appear here.
      </EmptyState>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('No file yetFiles appear here.');
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('leaves no empty box where the way on is elsewhere on the screen', () => {
    const { container, rerender } = render(
      <EmptyState title="No file yet" action={null}>
        Files appear here.
      </EmptyState>,
    );
    expect(container.querySelector(`.${styles.action}`)).toBeNull();
    expect(container.querySelector(`.${styles.icon}`)).toBeNull();

    rerender(
      <EmptyState title="No file yet" action={<button type="button">Add one</button>}>
        Files appear here.
      </EmptyState>,
    );
    expect(screen.getByRole('button', { name: 'Add one' }).parentElement).toHaveClass(styles.action ?? '');
  });
});
