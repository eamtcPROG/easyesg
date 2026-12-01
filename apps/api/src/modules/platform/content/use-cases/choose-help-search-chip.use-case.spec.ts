import {
  HelpSearchChipTakenError,
  HelpSearchChipsFullError,
  HelpSearchNotListedError,
  HelpSearchWordsBlankError,
} from '../errors/content.errors';
import { CHIPS_FULL, type HelpSearchStore, WORDS_CHOSEN } from '../interfaces/help-search-store.interface';
import type { HelpSearchChip } from '../models/help-search.model';
import { ChooseHelpSearchChip } from './choose-help-search-chip.use-case';

const CHIP: HelpSearchChip = {
  id: '01920000-0000-7000-8000-000000000001',
  locale: 'ro',
  words: 'ce inseamna scope 2',
  label: 'Ce înseamnă scope 2',
  chosenAt: new Date('2026-12-01T09:00:00Z'),
};

const storeAnswering = (input: { searched: boolean; chosen: Awaited<ReturnType<HelpSearchStore['choose']>> }) => {
  const asked: { searched: unknown[]; chosen: unknown[] } = { searched: [], chosen: [] };
  const store = {
    wasSearched: (query: unknown) => {
      asked.searched.push(query);
      return Promise.resolve(input.searched);
    },
    choose: (query: unknown) => {
      asked.chosen.push(query);
      return Promise.resolve(input.chosen);
    },
  } as unknown as HelpSearchStore;
  return { store, asked };
};

const command = { locale: 'ro', words: 'CE  înseamnă scope 2', label: '  Ce înseamnă   scope 2 ', today: '2026-12-01' } as const;

describe('ChooseHelpSearchChip', () => {
  it('chooses under the folded words, within A-23’s thirty days, with the label as written but its spaces made one', async () => {
    const { store, asked } = storeAnswering({ searched: true, chosen: CHIP });

    await expect(new ChooseHelpSearchChip(store).execute(command)).resolves.toBe(CHIP);

    expect(asked.searched).toEqual([{ locale: 'ro', words: 'ce inseamna scope 2', from: '2026-11-02' }]);
    expect(asked.chosen).toEqual([{ locale: 'ro', words: 'ce inseamna scope 2', label: 'Ce înseamnă scope 2', limit: 5 }]);
  });

  it('refuses words nobody searched in the window, choosing nothing', async () => {
    const { store, asked } = storeAnswering({ searched: false, chosen: CHIP });

    await expect(new ChooseHelpSearchChip(store).execute(command)).rejects.toThrow(HelpSearchNotListedError);
    expect(asked.chosen).toEqual([]);
  });

  it('refuses a sixth chip and words chosen already, as the store judged them', async () => {
    await expect(
      new ChooseHelpSearchChip(storeAnswering({ searched: true, chosen: CHIPS_FULL }).store).execute(command),
    ).rejects.toThrow(HelpSearchChipsFullError);
    await expect(
      new ChooseHelpSearchChip(storeAnswering({ searched: true, chosen: WORDS_CHOSEN }).store).execute(command),
    ).rejects.toThrow(HelpSearchChipTakenError);
  });

  it('refuses a label of space alone before asking the store anything', async () => {
    const { store, asked } = storeAnswering({ searched: true, chosen: CHIP });

    await expect(new ChooseHelpSearchChip(store).execute({ ...command, label: ' \t ' })).rejects.toThrow(
      HelpSearchWordsBlankError,
    );
    expect(asked.searched).toEqual([]);
  });
});
