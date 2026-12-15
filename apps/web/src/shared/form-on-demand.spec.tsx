import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { onDemandPart } from '@/client/on-demand/on-demand-part';
import ro from '@/messages/ro.json';
import { FormOnDemand } from './form-on-demand';

const words = ro.forms.onDemand;

const draw = (fetchPart: () => Promise<{ readonly label: string }>) =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <FormOnDemand part={onDemandPart(fetchPart)} whereUnavailable={<button type="button">Altă cale</button>}>
        {({ label }) => <p>{label}</p>}
      </FormOnDemand>
    </NextIntlClientProvider>,
  );

/** A form fetched when it is opened (task 276.1): what stands in its place until it arrives, and where it cannot. */
describe('FormOnDemand', () => {
  it('is fetched by being drawn, says so meanwhile, and gives way to the form', async () => {
    let arrive: (form: { readonly label: string }) => void = () => undefined;
    draw(() => new Promise((resolve) => (arrive = resolve)));
    expect(screen.getByRole('status')).toHaveTextContent(words.loading);

    arrive({ label: 'Formularul' });
    expect(await screen.findByText('Formularul')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says it could not be loaded and what to do, with the caller’s other way on, and tries again when asked', async () => {
    const fetchPart = vi
      .fn<() => Promise<{ readonly label: string }>>()
      .mockRejectedValueOnce(new Error('the chunk is gone'))
      .mockResolvedValueOnce({ label: 'Formularul' });
    draw(fetchPart);

    expect(await screen.findByText(words.unavailable.title)).toBeInTheDocument();
    expect(screen.getByText(words.unavailable.body)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Altă cale' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: words.unavailable.action }));
    expect(await screen.findByText('Formularul')).toBeInTheDocument();
    expect(screen.queryByText(words.unavailable.title)).toBeNull();
  });
});
