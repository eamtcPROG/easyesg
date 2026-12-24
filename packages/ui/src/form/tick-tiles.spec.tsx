import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TickTiles } from './tick-tiles';

const OPTIONS = [
  { value: 'climate', label: 'Climate' },
  { value: 'water', label: 'Water' },
  { value: 'waste', label: 'Waste' },
];

function Tiles({
  initial = [],
  onValueChange,
  error,
}: {
  initial?: readonly string[];
  onValueChange?: (value: readonly string[]) => void;
  error?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <TickTiles
      label="Topics"
      options={OPTIONS}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
      summary={`${value.length} of 3 chosen`}
      clearLabel="Clear all"
      error={error}
    />
  );
}

describe('TickTiles', () => {
  it('reports the answers in the list’s order, whichever was ticked first', async () => {
    const onValueChange = vi.fn();
    render(<Tiles onValueChange={onValueChange} />);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Waste' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Climate' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['climate', 'waste']);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Waste' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['climate']);
  });

  it('counts and offers to clear only while something is ticked', async () => {
    render(<Tiles />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Water' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3 chosen');
    expect(screen.getByRole('button', { name: 'Clear all' })).toBeInTheDocument();
  });

  it('puts focus on the first tile when the control that cleared them goes', async () => {
    render(<Tiles initial={['water', 'waste']} />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.getAllByRole('checkbox', { checked: false })).toHaveLength(3);
    expect(screen.getByRole('checkbox', { name: 'Climate' })).toHaveFocus();
  });

  it('marks the boxes, not the group, when the answer is refused', () => {
    render(<Tiles error="Choose at least one." />);

    const group = screen.getByRole('group', { name: 'Topics' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Choose at least one.');
    for (const box of screen.getAllByRole('checkbox')) expect(box).toHaveAttribute('aria-invalid', 'true');
  });
});
