import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SegmentedControl } from './segmented-control';

/**
 * `SegmentedControl`'s contract (task 265) — the parts no specimen shows.
 *
 * - **It is one radio group with one name**, so the platform's keyboard contract holds: Tab reaches the strip once, at
 *   the chosen segment, and the arrow keys move the choice. Four pressed buttons would pass every visual check and
 *   fail this, which is what the four hand-drawn copies were.
 * - **Controlled means controlled**: a choice reaches the caller, and the strip shows the caller's value rather than
 *   its own — A-22 writes the choice to the address, and a segment that chose itself would show a filter the list was
 *   not drawn under.
 * - **`null` is a value like any other**, so *every status* sits beside the statuses.
 * - **Two strips are two groups**: one name each, or choosing in one would clear the other.
 */
const VIEWS = [
  { value: 'all', label: 'All · 12' },
  { value: 'must_fix', label: 'Must fix · 3' },
  { value: 'review', label: 'Review · 9' },
] as const;

type View = (typeof VIEWS)[number]['value'];

function Controlled({ onValueChange }: { readonly onValueChange: (value: View) => void }) {
  const [value, setValue] = useState<View>('all');
  return (
    <SegmentedControl
      label="Show findings"
      options={VIEWS}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

describe('SegmentedControl (§11.5)', () => {
  it('is a radio group named for its choice, with a radio per segment named by its words, the value chosen', () => {
    render(<SegmentedControl label="Show findings" options={VIEWS} value="must_fix" onValueChange={() => {}} />);

    expect(screen.getByRole('radiogroup', { name: 'Show findings' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Must fix · 3' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'All · 12' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Review · 9' })).not.toBeChecked();
  });

  it('hands a choice to the caller and shows it, from a click on the segment’s words', async () => {
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);

    await userEvent.click(screen.getByText('Review · 9'));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('review');
    expect(screen.getByRole('radio', { name: 'Review · 9' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'All · 12' })).not.toBeChecked();
  });

  it('shows the caller’s value, not its own, when the caller does not take the choice', async () => {
    const onValueChange = vi.fn();
    render(<SegmentedControl label="Show findings" options={VIEWS} value="all" onValueChange={onValueChange} />);

    await userEvent.click(screen.getByText('Review · 9'));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('review');
    expect(screen.getByRole('radio', { name: 'All · 12' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Review · 9' })).not.toBeChecked();
  });

  it('takes one tab stop, at the chosen segment, and moves the choice with the arrow keys', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <Controlled onValueChange={onValueChange} />
        <button type="button">After</button>
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'All · 12' })).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Must fix · 3' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Must fix · 3' })).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('must_fix');

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('carries null as a value beside the others', async () => {
    const onValueChange = vi.fn();
    render(
      <SegmentedControl<'open' | null>
        label="Status"
        options={[
          { value: null, label: 'Every request' },
          { value: 'open', label: 'Open' },
        ]}
        value={null}
        onValueChange={onValueChange}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Every request' })).toBeChecked();
    await userEvent.click(screen.getByText('Open'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('open');
  });

  it('keeps two strips on one screen apart', () => {
    render(
      <>
        <SegmentedControl label="First" options={VIEWS} value="all" onValueChange={() => {}} />
        <SegmentedControl label="Second" options={VIEWS} value="review" onValueChange={() => {}} />
      </>,
    );

    const [first, second] = screen.getAllByRole('radiogroup');
    const firstName = first?.querySelector('input')?.getAttribute('name');
    const secondName = second?.querySelector('input')?.getAttribute('name');
    expect(firstName).toBeTruthy();
    expect(secondName).toBeTruthy();
    expect(firstName).not.toBe(secondName);
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(2);
  });

  it('says how many a segment holds after its word, and reads it with it', () => {
    render(
      <SegmentedControl
        label="Show"
        options={[
          { value: 'all', label: 'All', count: '11' },
          { value: 'changed', label: 'Changed' },
        ]}
        value="all"
        onValueChange={() => undefined}
      />,
    );

    expect(screen.getByRole('radio', { name: 'All 11' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Changed' })).not.toBeChecked();
  });
});
