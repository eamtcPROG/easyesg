import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './switch';

describe('Switch (§11.5)', () => {
  it('is a switch by role, named by its words, and says whether it is on', () => {
    render(<Switch label="Show only what’s left" checked={false} onCheckedChange={() => undefined} />);

    expect(screen.getByRole('switch', { name: 'Show only what’s left' })).not.toBeChecked();
  });

  it('applies at once: a press answers what it now is', () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Show only what’s left" checked={false} onCheckedChange={onCheckedChange} />);

    // The words are the control's too: a press on them turns it, as on every labelled control.
    fireEvent.click(screen.getByText('Show only what’s left'));
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('is the platform’s own disabled control where it may not be turned', () => {
    render(<Switch label="Show only what’s left" checked disabled onCheckedChange={() => undefined} />);

    expect(screen.getByRole('switch', { name: 'Show only what’s left' })).toBeDisabled();
  });
});
