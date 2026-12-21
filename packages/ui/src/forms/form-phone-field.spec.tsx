import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { phoneCountries } from '../form/phone-countries';
import { FormPhoneField } from './form-phone-field';
import { FormSummary } from './form-summary';

/**
 * The phone field bound to a form (task 286): one value for its two controls, judged when the number's box is left and
 * not at the first digit — the reason it has a binding of its own rather than `choice`'s.
 */
interface Contact {
  phone: string;
}

const MISSING = 'There is no number, so nobody can call you. Enter one.';
const TOO_SHORT = 'This number is too short to call. Enter all of it.';

function ContactForm({ onValid = vi.fn() }: { onValid?: (values: Contact) => void }) {
  const { control, handleSubmit } = useForm<Contact>({ mode: 'onTouched', defaultValues: { phone: '' } });

  return (
    <form onSubmit={(event) => void handleSubmit(onValid)(event)} noValidate>
      <FormSummary control={control} title="Some fields need attention" />
      <FormPhoneField
        control={control}
        name="phone"
        label="Phone"
        countryLabel="Country code"
        countries={phoneCountries('en')}
        rules={{ required: MISSING, minLength: { value: 12, message: TOO_SHORT } }}
      />
      <button type="submit">Send</button>
    </form>
  );
}

const number = () => screen.getByRole('textbox', { name: 'Phone' });

describe('FormPhoneField', () => {
  it('submits the country and the number as the one value the form holds', async () => {
    const user = userEvent.setup();
    const onValid = vi.fn();
    render(<ContactForm onValid={onValid} />);

    await user.type(number(), '69 123 456');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(onValid.mock.calls[0][0]).toEqual({ phone: '+373 69 123 456' });
  });

  it('is judged when its box is left, not while the number is being typed', async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(number(), '69');
    expect(number()).not.toHaveAttribute('aria-invalid', 'true');

    await user.tab();
    expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument();
    expect(number()).toHaveAttribute('aria-invalid', 'true');
  });

  it('is where the summary’s link leads', async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.click(screen.getByRole('button', { name: 'Send' }));

    const link = await screen.findByRole('link', { name: MISSING });
    expect(link).toHaveAttribute('href', `#${number().id}`);
  });
});
