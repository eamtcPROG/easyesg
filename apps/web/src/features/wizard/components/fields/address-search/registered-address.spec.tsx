import type { DisclosureValueWrite } from '@easyesg/contracts';
import { ANSWER_MAX_LENGTH } from '@easyesg/validation';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { searchAddresses } from '@/client/addresses/search-addresses';
import ro from '@/messages/ro.json';
import { BALTI_BUILDING, siteField } from '@/test/site-fixture';
import { RegisteredAddress } from './registered-address';

vi.mock('@/client/addresses/search-addresses', () => ({ searchAddresses: vi.fn() }));

/** A subsidiary's registered address (task 292): one answer, found or typed, in the box that is its field. */
const WORDS = ro.organization.wizard.addressSearch;
const LABEL = 'Sediul social al filialei';
const asked = vi.mocked(searchAddresses);

const element = (valueText: string | null, onCommit: (write: DisclosureValueWrite) => void) => (
  <NextIntlClientProvider
    locale="ro"
    messages={{ organization: ro.organization, vocabulary: { countries: { MD: 'Republica Moldova' } } }}
  >
    <RegisteredAddress
      field={siteField({ elementKey: 'RegisteredAddressOfTheSubsidiary', label: LABEL, valueText })}
      describedBy="help"
      onCommit={onCommit}
    />
  </NextIntlClientProvider>
);

const open = (valueText: string | null = null) => {
  const onCommit = vi.fn<(write: DisclosureValueWrite) => void>();
  const { rerender } = render(element(valueText, onCommit));
  return {
    onCommit,
    box: screen.getByRole('combobox', { name: LABEL }),
    serve: (next: string | null) => rerender(element(next, onCommit)),
  };
};

beforeEach(() => asked.mockReset());

describe('RegisteredAddress', () => {
  it('stores the address chosen as one line, and asks near nowhere', async () => {
    asked.mockResolvedValue([BALTI_BUILDING]);
    const { box, onCommit } = open();

    fireEvent.change(box, { target: { value: 'Independenței 12' } });
    fireEvent.mouseDown(await screen.findByRole('option'));

    const line = 'Strada Independenței 12, Bălți, MD-3100, Republica Moldova';
    expect(asked).toHaveBeenCalledWith({ query: 'Independenței 12', near: null });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ valueText: line }));
    fireEvent.blur(box);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('keeps an address typed by hand as it was typed, once the box is left', () => {
    const { box, onCommit } = open();

    fireEvent.change(box, { target: { value: '12 Rue de la Paix, Paris' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(box);

    expect(onCommit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ valueText: '12 Rue de la Paix, Paris' }));
  });

  it('writes nothing for a box left as it was found', () => {
    const { box, onCommit } = open('Strada Gării 8, Orhei');
    fireEvent.focus(box);
    fireEvent.blur(box);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('takes the stored answer that arrives later, and never over what is being typed', () => {
    const { box, serve } = open();
    serve('Strada Gării 8, Orhei');
    expect(box).toHaveValue('Strada Gării 8, Orhei');

    fireEvent.change(box, { target: { value: 'Strada Gării 10' } });
    serve('Strada Unirii 1, Cahul');
    expect(box).toHaveValue('Strada Gării 10');
  });

  it('refuses at the field a text no cell of the report can hold', () => {
    const { box, onCommit } = open();
    fireEvent.change(box, { target: { value: 'a'.repeat(ANSWER_MAX_LENGTH + 1) } });
    fireEvent.blur(box);

    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('says the box takes the address by hand when the search cannot be reached', async () => {
    asked.mockResolvedValue(null);
    const { box } = open();
    fireEvent.change(box, { target: { value: 'Strada Gării' } });
    expect(await screen.findByText(WORDS.registered.byHand)).toBeInTheDocument();
  });
});
