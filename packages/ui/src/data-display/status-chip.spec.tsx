import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusChip } from './status-chip';
import styles from './status-chip.module.css';
import { STATUS_MEANING } from './status-chip-vocabulary';

describe('StatusChip', () => {
  // A meaning with no rule of its own renders an uncoloured pill and nothing fails, so each must reach a class.
  it.each(Object.values(STATUS_MEANING))('has a look of its own for %s', (meaning) => {
    render(<StatusChip meaning={meaning}>A state</StatusChip>);
    expect(styles[meaning]).toBeTruthy();
    expect(screen.getByText('A state')).toHaveClass(styles[meaning]);
  });
});
