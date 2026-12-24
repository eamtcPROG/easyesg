import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OverflowMenu } from '../navigation/overflow-menu';
import { RowControl } from './row-control';
import styles from './row-control.module.css';

describe('RowControl', () => {
  it('keeps no place for a menu a row does not have, so the control is the whole cell', () => {
    const { container } = render(
      <RowControl>
        <button type="button">Withdraw request</button>
      </RowControl>,
    );
    expect(screen.getByRole('button', { name: 'Withdraw request' }).parentElement).toBe(container.firstElementChild);
    expect(container.querySelector(`.${styles.menu}`)).toBeNull();
  });

  it('joins a row’s menu to its control, each still its own button', () => {
    const { container } = render(
      <RowControl
        menu={
          <OverflowMenu label="Actions for Moara" items={[{ key: 'end', label: 'End engagement…', onSelect: vi.fn() }]} />
        }
      >
        <button type="button">Enter</button>
      </RowControl>,
    );
    expect(container.firstElementChild).toHaveClass(styles.joined ?? '');
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Enter',
      'Actions for Moara',
    ]);
  });
});
