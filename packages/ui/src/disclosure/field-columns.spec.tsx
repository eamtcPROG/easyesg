import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DisclosureField } from './disclosure-field';
import { FieldColumns } from './field-columns';
import { COLUMNS_OF } from './field-columns-vocabulary';

describe('FieldColumns (task 290)', () => {
  it('sets a figure’s parts side by side, each still its own question', () => {
    const { container } = render(
      <FieldColumns>
        {['Renewable', 'Non-renewable'].map((label) => (
          <DisclosureField key={label} label={label} help={null} notAvailable={<button type="button">Not available</button>}>
            <input aria-label={label} />
          </DisclosureField>
        ))}
      </FieldColumns>,
    );

    expect(screen.getAllByRole('group').map((group) => group.getAttribute('aria-labelledby'))).toHaveLength(2);
    expect(screen.getByRole('group', { name: 'Renewable' })).toBeInTheDocument();
    // What the field's stylesheet reads to drop its card and stack its head — the anatomy is the field's either way.
    expect(container.querySelector('[data-field-columns]')?.children).toHaveLength(2);
  });

  it('says it sets out an address, whose street the stylesheet gives a line of its own (task 292)', () => {
    const { container } = render(
      <FieldColumns of={COLUMNS_OF.ADDRESS}>
        <span>street</span>
      </FieldColumns>,
    );
    expect(container.querySelector('[data-field-columns]')).toHaveAttribute('data-field-columns', 'address');
  });
});
