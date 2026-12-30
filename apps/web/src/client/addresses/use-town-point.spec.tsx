import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import { useTownPoint } from './use-town-point';

const search = vi.hoisted(() => ({ asked: [] as string[], answer: [] as unknown[] | null }));
vi.mock('./search-addresses', () => ({
  searchAddresses: ({ query }: { readonly query: string }) => {
    search.asked.push(query);
    return Promise.resolve(search.answer);
  },
}));

const BALTI = { ...VILLAGE, settlement: 'Bălți', district: 'Municipiul Bălți', latitude: '47.7640', longitude: '27.9290' };

const looking = (props: { readonly town: string; readonly wanted: boolean }) => {
  const client = new QueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook((given: typeof props) => useTownPoint(given), { initialProps: props, wrapper });
};

const settled = (milliseconds = 0) => act(() => vi.advanceTimersByTimeAsync(milliseconds));

/** Where a site's town is (task 315), for a map with no pin to open on. */
describe('useTownPoint', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    search.asked = [];
    search.answer = [BALTI];
  });
  afterEach(() => vi.useRealTimers());

  it('finds the town by its name', async () => {
    const { result } = looking({ town: 'Bălți', wanted: true });
    expect(result.current).toBeNull();
    await settled();
    expect(result.current).toEqual({ latitude: '47.7640', longitude: '27.9290' });
  });

  it('asks nothing until it is wanted, nor for a site with no town', async () => {
    const { rerender } = looking({ town: 'Bălți', wanted: false });
    await settled(1_000);
    rerender({ town: '  ', wanted: true });
    await settled(1_000);
    expect(search.asked).toEqual([]);
  });

  it('asks for a town once its typing pauses, and once however many sites are in it', async () => {
    const { result, rerender } = looking({ town: '', wanted: true });
    for (const town of ['Bă', 'Băl', 'Bălți']) {
      rerender({ town, wanted: true });
      await settled(100);
    }
    expect(search.asked).toEqual([]);
    await settled(400);
    expect(search.asked).toEqual(['Bălți']);
    rerender({ town: 'BALTI', wanted: true });
    await settled(500);
    expect(search.asked).toHaveLength(1);
    expect(result.current).toEqual({ latitude: '47.7640', longitude: '27.9290' });
  });

  it('passes over a town of that name in another country, which the map does not cover', async () => {
    search.answer = [{ ...BALTI, countryCode: 'RO', latitude: '45.1' }, BALTI];
    const { result } = looking({ town: 'Bălți', wanted: true });
    await settled();
    expect(result.current).toMatchObject({ latitude: '47.7640' });
  });

  it.each([
    ['another place of a like name', [VILLAGE]],
    ['a street of that town alone', [BALTI_BUILDING]],
    ['nothing', []],
    ['no answer', null],
  ])('knows no town from %s', async (_what, answer) => {
    search.answer = answer;
    const { result } = looking({ town: 'Bălți', wanted: true });
    await settled(1_000);
    expect(result.current).toBeNull();
  });
});
