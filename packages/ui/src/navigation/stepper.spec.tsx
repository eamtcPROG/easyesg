import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stepper } from './stepper';

const STEPS = [
  { key: 'confirm', name: 'Confirm it’s you' },
  { key: 'connect', name: 'Connect your app' },
  { key: 'codes', name: 'Save recovery codes' },
];

describe('Stepper', () => {
  it('says which step is current, which are done, and where that is in words', () => {
    render(<Stepper label="Setup" steps={STEPS} current={2} position="Step 2 of 3" doneLabel="done" />);

    expect(screen.getByRole('list', { name: 'Setup' })).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();

    const [confirm, connect, codes] = screen.getAllByRole('listitem');
    expect(confirm).toHaveTextContent('Confirm it’s you done');
    expect(confirm).not.toHaveAttribute('aria-current');
    expect(connect).toHaveAttribute('aria-current', 'step');
    expect(codes).not.toHaveTextContent('done');
    expect(codes).not.toHaveAttribute('aria-current');
  });

  it('offers no step as a link', () => {
    render(<Stepper label="Setup" steps={STEPS} current={3} position="Step 3 of 3" doneLabel="done" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
