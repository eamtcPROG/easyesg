import { QueryClient, QueryClientProvider, queryOptions, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openingRead } from './opening-read';
import { createScreenOpening, type OpeningMatch } from './screen-opening';

/** A console's client and its opening, wired as `providers.tsx` wires them, over a read the spec counts. */
function aConsole() {
  const opening = createScreenOpening();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 0, refetchOnMount: opening.readsOnMount } },
  });
  const read = vi.fn(() => Promise.resolve('un rând'));
  const query = queryOptions({ queryKey: ['coadă'], queryFn: read });
  const startChunk = vi.fn();
  const match = (overrides: Partial<OpeningMatch> = {}): OpeningMatch => ({
    routeId: '/_realm/coadă',
    cause: 'enter',
    search: {},
    params: {},
    staticData: { reads: () => [openingRead(query)] },
    ...overrides,
  });

  function Queue() {
    return <p>{useQuery(query).data ?? 'se încarcă'}</p>;
  }
  const draw = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <Queue />
      </QueryClientProvider>,
    );

  const open = (matches: readonly OpeningMatch[]) => opening.open({ queryClient, matches, startChunk });

  return { draw, match, open, query, queryClient, read, startChunk };
}

const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('createScreenOpening (task 277.1)', () => {
  it('starts the chunk and the reads of every screen an address enters', () => {
    const { match, open, read, startChunk } = aConsole();

    open([match({ routeId: '/_realm', staticData: {} }), match()]);

    expect(startChunk.mock.calls).toEqual([['/_realm'], ['/_realm/coadă']]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('starts nothing for a screen that stays: the screen itself reads what its address now asks', () => {
    const { match, open, read, startChunk } = aConsole();

    open([match({ cause: 'stay' })]);

    expect(startChunk).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it('hands a screen its address, so what is started is what the screen will ask', () => {
    const { match, open } = aConsole();
    const reads = vi.fn(() => []);

    open([match({ search: { page: 3 }, params: { runId: 'r-1' }, staticData: { reads } })]);

    expect(reads).toHaveBeenCalledWith({ search: { page: 3 }, params: { runId: 'r-1' } });
  });

  it('draws an answer that arrived before the screen did, without asking twice', async () => {
    const { draw, match, open, read } = aConsole();
    open([match()]);
    await settled();

    draw();
    await settled();

    expect(screen.getByText('un rând')).toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('joins a read still on its way when the screen arrives first', async () => {
    const { draw, match, open, read } = aConsole();
    open([match()]);

    draw();
    expect(screen.getByText('se încarcă')).toBeInTheDocument();

    expect(await screen.findByText('un rând')).toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('spares one drawing only: what mounts over the answer later reads it again', async () => {
    const { draw, match, open, read } = aConsole();
    open([match()]);
    await settled();
    const first = draw();
    await settled();
    first.unmount();

    draw();
    await settled();

    expect(read).toHaveBeenCalledTimes(2);
  });

  it('reads again on the next opening, whatever the cache holds', async () => {
    const { draw, match, open, read } = aConsole();
    open([match()]);
    draw().unmount();
    await settled();

    open([match()]);
    draw();
    await settled();

    expect(read).toHaveBeenCalledTimes(2);
  });

  it('leaves a read no opening started to the screen that makes it', async () => {
    const { draw, queryClient, query, read } = aConsole();
    queryClient.setQueryData(query.queryKey, 'de mai devreme');

    draw();
    await settled();

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('forgets an answer nobody drew once another address opens', async () => {
    const { draw, match, open, read } = aConsole();
    open([match()]);
    await settled();

    open([match({ staticData: {} })]);
    draw();
    await settled();

    expect(read).toHaveBeenCalledTimes(2);
  });
});
