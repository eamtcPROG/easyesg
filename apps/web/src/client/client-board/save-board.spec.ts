import { describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { BOARD_EXPORT_PATH, saveBoard } from './save-board';

const WORKBOOK = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('saveBoard (task 118.4)', () => {
  it('saves the workbook under the name the answer gives, through the pass-through', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        new Response(new Uint8Array([80, 75]), {
          headers: { 'content-type': WORKBOOK, 'content-disposition': 'attachment; filename="board.xlsx"' },
        }),
      ),
    );
    const save = vi.fn();

    await expect(saveBoard({ fetch, save })).resolves.toEqual({ status: API_OUTCOME.Ok, value: null, messages: [] });
    expect(fetch.mock.calls[0]?.[0]).toBe(BOARD_EXPORT_PATH);
    const [file] = save.mock.calls[0] as [{ blob: Blob; name: string }];
    expect(file.name).toBe('board.xlsx');
    expect(file.blob).toBeInstanceOf(Blob);
  });

  it('reads a refusal as the api’s own problem and saves nothing', async () => {
    const save = vi.fn();
    const outcome = await saveBoard({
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

  it('reads no answer, and an answer that is not the workbook, as unreachable', async () => {
    const save = vi.fn();
    await expect(saveBoard({ fetch: () => Promise.reject(new TypeError('offline')), save })).resolves.toEqual({
      status: API_OUTCOME.Unreachable,
    });
    await expect(
      saveBoard({ fetch: () => Promise.resolve(new Response('<html>', { headers: { 'content-type': 'text/html' } })), save }),
    ).resolves.toEqual({ status: API_OUTCOME.Unreachable });
    expect(save).not.toHaveBeenCalled();
  });
});
