import { API_OUTCOME, type FieldStanding } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFieldStandings } from '@/server/data/help-work';
import { ReaderWork } from './reader-work';

/**
 * S-33's card for the reader's work (tasks 235, 275.3): the field it opens in the draft, or the save toggle alone. The
 * cards read their own words, which an async component cannot do under a client render, so each is a stand-in here.
 */
vi.mock('@/server/data/help-work', () => ({ readFieldStandings: vi.fn() }));
vi.mock('./save-for-later', () => ({
  SaveForLater: ({ save }: { save: React.ReactNode }) => <section>save card {save}</section>,
}));
vi.mock('./apply-to-report', () => ({
  ApplyToReport: ({
    draft,
    field,
    save,
  }: {
    draft: { report: { id: string } };
    field: { label: string; standing: FieldStanding };
    save: React.ReactNode;
  }) => (
    <section>
      apply {draft.report.id} {field.standing.module} {field.label} {field.standing.answered ? 'answered' : 'unanswered'}
      {save}
    </section>
  ),
}));

const readStandings = vi.mocked(readFieldStandings);

const SCOPE_1 = 'GrossScope1GreenhouseGasEmissions';
const SCOPE_2 = 'GrossLocationBasedScope2GreenhouseGasEmissions';
const standing = (elementKey: string, answered: boolean): FieldStanding => ({
  elementKey,
  module: 'B3',
  dimensionKey: '',
  ordinal: 0,
  answered,
});
const standings = (items: FieldStanding[]) =>
  ({ status: API_OUTCOME.Ok, value: { items, total: items.length }, messages: [] }) as never;

const draw = async () =>
  render(
    await ReaderWork({
      draft: { report: { id: 'r1' }, module: null } as never,
      fields: [
        { key: SCOPE_1, label: 'Scope 1' },
        { key: SCOPE_2, label: 'Scope 2' },
      ],
      lang: undefined,
      save: <p>toggle</p>,
    }),
  );

afterEach(() => vi.clearAllMocks());

describe('ReaderWork (S-33; tasks 235, 275.3)', () => {
  it('opens the first of the article’s fields the draft leaves unanswered, with the toggle', async () => {
    readStandings.mockResolvedValue(standings([standing(SCOPE_1, true), standing(SCOPE_2, false)]));
    await draw();

    expect(readStandings).toHaveBeenCalledExactlyOnceWith({ reportId: 'r1', elements: [SCOPE_1, SCOPE_2] });
    expect(screen.getByText('apply r1 B3 Scope 2 unanswered')).toBeInTheDocument();
    expect(screen.getByText('toggle')).toBeInTheDocument();
    expect(screen.queryByText(/save card/)).toBeNull();
  });

  it('leaves the toggle on its own card where the report presents none of them', async () => {
    readStandings.mockResolvedValue(standings([]));
    await draw();
    expect(screen.queryByText(/^apply /)).toBeNull();
    expect(screen.getByText('save card')).toHaveTextContent('toggle');
  });

  it('leaves it so too where the standings cannot be read, rather than guess a field', async () => {
    readStandings.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    await draw();
    expect(screen.queryByText(/^apply /)).toBeNull();
    expect(screen.getByText('save card')).toBeInTheDocument();
  });
});
