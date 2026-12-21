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

  it('draws no lock on what the company’s record says', () => {
    const { container } = render(
      <ReadOnlyValue kind={READ_ONLY_KIND.COMPANY_RECORD}>1003600012345</ReadOnlyValue>,
    );
    expect(container.querySelector('svg')).toBeNull();
  });
});
