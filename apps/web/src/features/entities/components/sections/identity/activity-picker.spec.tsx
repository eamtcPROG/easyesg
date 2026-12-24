import type { NaceCodeMatch } from '@easyesg/contracts';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { ActivityPicker } from './activity-picker';

/**
 * An entity's activities of an earlier classifier, as S-13 shows and replaces them (task 297; project owner, 23 Dec
 * 2026), against the real Romanian catalogue. What each replacement does to the list is `activity-revision.spec.ts`'s;
 * these cases hold what a reader is offered, and where focus goes once the control they pressed is gone.
 */
vi.mock('../../../actions/actions', () => ({ searchActivityCodesAction: vi.fn(() => Promise.resolve([])) }));

const SOFTWARE: NaceCodeMatch = {
  key: '2:62.01',
  code: '62.01',
  label: 'Realizarea soft-ului la comandă',
  successors: [{ key: '2.1:62.10', code: '62.10', label: 'Realizarea soft-ului' }],
};
const RESTAURANTS: NaceCodeMatch = {
  key: '2:56.10',
  code: '56.10',
  label: 'Restaurante',
  successors: [
    { key: '2.1:56.11', code: '56.11', label: 'Restaurante cu servire' },
    { key: '2.1:56.12', code: '56.12', label: 'Unități mobile de alimentație' },
  ],
};
const UNKNOWN: NaceCodeMatch = { key: '2:99.98', code: '99.98', label: 'O activitate veche', successors: [] };
const BREAD: NaceCodeMatch = { key: '2.1:10.71', code: '10.71', label: 'Fabricarea pâinii', successors: null };

function Harness({ held }: { readonly held: readonly NaceCodeMatch[] }) {
  const [chosen, setChosen] = useState(held);
  return <ActivityPicker chosen={chosen} suggestions={[]} onChange={setChosen} />;
}

const renderPicker = (...held: NaceCodeMatch[]) => {
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <Harness held={held} />
    </NextIntlClientProvider>,
  );
  return userEvent.setup();
};
const list = () => screen.getByRole('list', { name: 'Activitățile alese' });
const rows = () => within(list()).getAllByRole('listitem').map((row) => row.textContent);

describe('S-13 · activities of an earlier classifier', () => {
  beforeAll(() => {
    // jsdom has neither, and Radix's select reads both as it opens.
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.scrollIntoView = () => undefined;
  });

  it('says nothing about a classifier where every activity is in force', () => {
    renderPicker(BREAD);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(rows()).toEqual([expect.stringContaining('Fabricarea pâinii')]);
  });

  it('shows each old code by its old name with what it became', () => {
    renderPicker(BREAD, SOFTWARE, RESTAURANTS, UNKNOWN);

    expect(screen.getByRole('alert')).toHaveTextContent('3 activități sunt din ediția anterioară a CAEM');
    const [bread, software, restaurants, unknown] = within(list()).getAllByRole('listitem');
    expect(bread).not.toHaveTextContent('ediția nouă');
    expect(software).toHaveTextContent(/62\.01.*Realizarea soft-ului la comandă.*În ediția nouă:.*62\.10.*Realizarea soft-ului/u);
    expect(within(restaurants).getByRole('combobox', { name: 'Ce a devenit codul 56.10 în ediția nouă' })).toBeInTheDocument();
    expect(unknown).toHaveTextContent('Ediția nouă nu are un cod corespunzător.');
  });

  it('takes the clear ones in one press, leaves the split one, and keeps focus on the activities', async () => {
    const user = renderPicker(BREAD, SOFTWARE, RESTAURANTS);

    await user.click(screen.getByRole('button', { name: 'Preluați codul nou' }));

    expect(rows()).toEqual([
      expect.stringContaining('10.71'),
      expect.stringContaining('62.10'),
      expect.stringContaining('56.10'),
    ]);
    expect(list()).toHaveFocus();
    // Nothing clear is left, so there is no press to offer; the split one is still asked about.
    expect(screen.queryByRole('button', { name: /^Preluați/u })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('O activitate este din ediția anterioară a CAEM');
  });

  it('replaces a split one by the successor chosen, and then has nothing left to say', async () => {
    const user = renderPicker(RESTAURANTS);

    await user.click(screen.getByRole('combobox', { name: 'Ce a devenit codul 56.10 în ediția nouă' }));
    await user.click(screen.getByRole('option', { name: /Unități mobile/u }));

    expect(rows()).toEqual([expect.stringMatching(/^56\.12Unități mobile de alimentație/u)]);
    await vi.waitFor(() => expect(list()).toHaveFocus());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
