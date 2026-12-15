import { HelpSearchWordsBlankError } from '../errors/content.errors';
import type { HelpSearchStore } from '../interfaces/help-search-store.interface';
import { HelpSearches } from './help-searches.service';

const recordingStore = () => {
  const recorded: unknown[] = [];
  const store = {
    record: (row: unknown) => {
      recorded.push(row);
      return Promise.resolve();
    },
    chips: () =>
      Promise.resolve([
        { id: 'a', locale: 'ro', words: 'scope 2', label: 'Scope 2', chosenAt: new Date() },
        { id: 'b', locale: 'ro', words: 'cine vede raportul', label: 'Cine vede raportul', chosenAt: new Date() },
      ]),
  } as unknown as HelpSearchStore;
  return { store, recorded };
};

describe('HelpSearches', () => {
  it('records a search under its folded words, with the count the web’s search kept', async () => {
    const { store, recorded } = recordingStore();

    await new HelpSearches(store).record({ words: ' Ce  ÎNSEAMNĂ scope 2', locale: 'ro', matched: 3 });

    expect(recorded).toEqual([{ kind: 'search', words: 'ce inseamna scope 2', locale: 'ro', matched: 3 }]);
  });

  it('records a reader’s report with no count, as its own kind', async () => {
    const { store, recorded } = recordingStore();

    await new HelpSearches(store).report({ words: 'Factura   pentru energie', locale: 'ro' });

    expect(recorded).toEqual([{ kind: 'report', words: 'factura pentru energie', locale: 'ro', matched: null }]);
  });

  it('records nothing for words that fold to nothing', async () => {
    const { store, recorded } = recordingStore();

    await expect(new HelpSearches(store).record({ words: '́', locale: 'ro', matched: 0 })).rejects.toThrow(
      HelpSearchWordsBlankError,
    );
    expect(recorded).toEqual([]);
  });

  it('serves the chips’ labels in the order they were chosen', async () => {
    await expect(new HelpSearches(recordingStore().store).chosen({ locale: 'ro' })).resolves.toEqual([
      'Scope 2',
      'Cine vede raportul',
    ]);
  });
});
