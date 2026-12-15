import { describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { saveWorkbook } from './save-workbook';

const WORKBOOK = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PATH = '/api/v1/monitor/figures/export?year=2026';

describe('saveWorkbook (tasks 118.4, 250.3)', () => {
  it('saves the workbook under the name the answer gives, from the path it is given', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        new Response(new Uint8Array([80, 75]), {
          headers: { 'content-type': WORKBOOK, 'content-disposition': 'attachment; filename="figures.xlsx"' },
        }),
      ),
    );
    const save = vi.fn();

    await expect(saveWorkbook({ path: PATH, fallbackName: 'fallback.xlsx', fetch, save })).resolves.toEqual({
      status: API_OUTCOME.Ok,
      value: null,
      messages: [],
    });
    expect(fetch.mock.calls[0]?.[0]).toBe(PATH);
    const [file] = save.mock.calls[0] as [{ blob: Blob; name: string }];
    expect(file.name).toBe('figures.xlsx');
    expect(file.blob).toBeInstanceOf(Blob);
  });

  it('saves under the fallback name where the answer names none', async () => {
    const save = vi.fn();
    await saveWorkbook({
      path: PATH,
      fallbackName: 'fallback.xlsx',
      fetch: () => Promise.resolve(new Response(new Uint8Array([80, 75]), { headers: { 'content-type': WORKBOOK } })),
      save,
    });
    expect((save.mock.calls[0] as [{ name: string }])[0].name).toBe('fallback.xlsx');
  });

  it('reads a refusal as the api’s own problem and saves nothing', async () => {
    const save = vi.fn();
    const outcome = await saveWorkbook({
      path: PATH,
      fallbackName: 'fallback.xlsx',
      fetch: () =>
        Promise.resolve(
          Response.json(
            { type: 'https://easyesg.md/problems/entitlement-not-granted', status: 403, title: 'Nu este inclus.' },
            { status: 403 },
          ),
        ),
      save,
    });

    expect(outcome).toMatchObject({ status: API_OUTCOME.Problem, problem: { status: 403, title: 'Nu este inclus.' } });
    expect(save).not.toHaveBeenCalled();
  });

  it('reads no answer, and an answer that is not a workbook, as unreachable', async () => {
    const save = vi.fn();
    await expect(
      saveWorkbook({ path: PATH, fallbackName: 'x.xlsx', fetch: () => Promise.reject(new TypeError('offline')), save }),
    ).resolves.toEqual({ status: API_OUTCOME.Unreachable });
    await expect(
      saveWorkbook({
        path: PATH,
        fallbackName: 'x.xlsx',
        fetch: () => Promise.resolve(new Response('<html>', { headers: { 'content-type': 'text/html' } })),
        save,
      }),
    ).resolves.toEqual({ status: API_OUTCOME.Unreachable });
    expect(save).not.toHaveBeenCalled();
  });
});
