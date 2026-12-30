import type { AddressMatch, NearbyPoint } from '@easyesg/contracts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { searchAddresses } from '@/client/addresses/search-addresses';
import ro from '@/messages/ro.json';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import { SiteSearch } from './site-search';

vi.mock('@/client/addresses/search-addresses', () => ({ searchAddresses: vi.fn() }));

/** A site's search (task 292): what it asks, what it offers, and what a reader is told when nothing can be asked. */
const WORDS = ro.organization.wizard.site.search;
const ADDRESSES = ro.organization.location.search;
const asked = vi.mocked(searchAddresses);
const NEAR: NearbyPoint = { latitude: '47.761200', longitude: '27.928900' };

const open = (over: { readonly mapped?: boolean; readonly near?: () => NearbyPoint | null } = {}) => {
  const onChoose = vi.fn<(match: AddressMatch) => void>();
  render(
    <NextIntlClientProvider
      locale="ro"
      messages={{ organization: ro.organization, vocabulary: { countries: { MD: 'Republica Moldova' } } }}
    >
      <SiteSearch position={1} mapped={over.mapped ?? true} near={over.near ?? (() => null)} onChoose={onChoose} />
    </NextIntlClientProvider>,
  );
  const box = screen.getByRole('combobox', { name: WORDS.label });
  return { box, onChoose, type: (value: string) => fireEvent.change(box, { target: { value } }) };
};

beforeEach(() => asked.mockReset());

describe('SiteSearch', () => {
  it('asks once for what was typed, near the other sites, and offers what came back', async () => {
    asked.mockResolvedValue([BALTI_BUILDING, VILLAGE]);
    const { type } = open({ near: () => NEAR });

    type('Independ');
    type('Independenței 12');

    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(asked).toHaveBeenCalledWith({ query: 'Independenței 12', near: NEAR });
    expect(
      screen.getByRole('option', { name: 'Strada Independenței 12 Bălți, MD-3100, Republica Moldova' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /^Costești .*Raionul Ialoveni/u })).toBeInTheDocument();
    expect(screen.getByText(ADDRESSES.credit)).toBeInTheDocument();
  });

  it('hands on the address chosen and says it whole in the box', async () => {
    asked.mockResolvedValue([BALTI_BUILDING]);
    const { box, onChoose, type } = open();

    type('Independenței 12');
    fireEvent.mouseDown(await screen.findByRole('option'));

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(BALTI_BUILDING);
    expect(box).toHaveValue('Strada Independenței 12, Bălți, MD-3100, Republica Moldova');
    // Choosing asks for nothing more: the reader has settled the question.
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('says the fields take the address by hand when the search cannot be reached, never that nothing was found', async () => {
    asked.mockResolvedValue(null);
    const { type } = open();

    type('Independenței 12');

    expect(await screen.findByText(ADDRESSES.byHand)).toHaveAttribute('role', 'status');
    expect(screen.getByText(ADDRESSES.unavailable)).toBeInTheDocument();
    expect(screen.queryByText(ADDRESSES.none)).not.toBeInTheDocument();
  });

  it('says that nothing was found, once the search has come back', async () => {
    let answer: (matches: readonly AddressMatch[]) => void = () => undefined;
    asked.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { type } = open();

    type('Strada care nu există');
    await waitFor(() => expect(asked).toHaveBeenCalled());
    expect(screen.queryByText(ADDRESSES.none)).not.toBeInTheDocument();

    answer([]);
    expect(await screen.findByText(ADDRESSES.none)).toBeInTheDocument();
  });

  it('offers the map only while there is one to put a pin on', () => {
    const { box } = open({ mapped: false });
    fireEvent.focus(box);

    expect(screen.getByText(WORDS.guideWithoutMap)).toBeInTheDocument();
    expect(screen.queryByText(ADDRESSES.pinYourself)).not.toBeInTheDocument();
  });
});
