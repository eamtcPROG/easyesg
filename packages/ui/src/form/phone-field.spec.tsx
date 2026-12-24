import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PhoneField, type PhoneFieldProps } from './phone-field';
import { phoneCountries } from './phone-countries';

/** What the field shows against what its form holds (task 286). Where a number splits is `phone-number.spec.ts`'s. */
const COUNTRIES = phoneCountries('en');

function Field({
  initial = '',
  onValueChange,
  ...props
}: { initial?: string } & Partial<Pick<PhoneFieldProps, 'onValueChange' | 'error' | 'help' | 'name'>>) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <PhoneField
        label="Phone"
        countryLabel="Country code"
        id="phone"
        countries={COUNTRIES}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onValueChange?.(next);
        }}
        {...props}
      />
      <button type="button" onClick={() => setValue('+40 721 123 456')}>
        Load a record
      </button>
    </>
  );
}

const number = () => screen.getByRole('textbox', { name: 'Phone' });
const picker = () => screen.getByRole('combobox', { name: 'Country code' });

describe('PhoneField', () => {
  it('starts at Moldova, says its name to a screen reader, and reports nothing on its own', () => {
    const onValueChange = vi.fn();
    render(<Field onValueChange={onValueChange} />);

    expect(picker()).toHaveTextContent('MDMoldova+373');
    expect(number()).toHaveValue('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps what was typed on screen while the form gets the whole number', async () => {
    const onValueChange = vi.fn();
    render(<Field onValueChange={onValueChange} />);

    await userEvent.type(number(), '069 123 456');
    expect(number()).toHaveValue('069 123 456');
    expect(onValueChange).toHaveBeenLastCalledWith('+373 69 123 456');
  });

  it('changes the country for a number pasted with its own code', async () => {
    render(<Field />);

    await userEvent.click(number());
    await userEvent.paste('+40 721 123 456');
    expect(picker()).toHaveTextContent('+40');
    expect(number()).toHaveValue('721 123 456');
  });

  it('shows a value that arrived from elsewhere in place of what was typed', async () => {
    render(<Field />);

    await userEvent.type(number(), '69');
    await userEvent.click(screen.getByRole('button', { name: 'Load a record' }));
    expect(picker()).toHaveTextContent('+40');
    expect(number()).toHaveValue('721 123 456');
  });

  it('puts the error and the help on the number, which a summary’s link reaches', () => {
    render(<Field error="Enter a whole number." help="So support can call you." />);

    expect(number()).toHaveAttribute('id', 'phone');
    expect(number()).toHaveAttribute('aria-invalid', 'true');
    expect(number()).toHaveAccessibleDescription('Enter a whole number. So support can call you.');
  });

  it('submits one value under its name', () => {
    const { container } = render(
      <form>
        <Field name="phone" initial="+373 69 123 456" />
      </form>,
    );
    expect(new FormData(container.querySelector('form') ?? undefined).getAll('phone')).toEqual(['+373 69 123 456']);
  });
});
