import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReadOnlyValue } from './read-only-value';
import { READ_ONLY_KIND } from './read-only-value-vocabulary';

describe('ReadOnlyValue', () => {
  it('says why a locked value will not open, and offers no control', () => {
    render(
      <ReadOnlyValue kind={READ_ONLY_KIND.LOCKED} lockLabel="Locked: this report is filed" unit="MWh">
        900
      </ReadOnlyValue>,
    );

    expect(screen.getByText('Locked: this report is filed')).toBeInTheDocument();
    expect(screen.getByText('900')).toBeInTheDocument();
    expect(screen.getByText('MWh')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('draws no lock on what is changed somewhere else', () => {
    const { container } = render(<ReadOnlyValue kind={READ_ONLY_KIND.ELSEWHERE}>1003600012345</ReadOnlyValue>);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('draws no lock on an answer another page is still waiting for', () => {
    const { container } = render(
      <ReadOnlyValue kind={READ_ONLY_KIND.NOT_ANSWERED} lockLabel={null} unit="tCO₂e">
        Not answered
      </ReadOnlyValue>,
    );

    expect(screen.getByText('Not answered')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });
});
