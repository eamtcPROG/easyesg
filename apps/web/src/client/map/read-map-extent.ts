import { readResultObject, type MapExtent } from '@easyesg/contracts';

/**
 * `GET /api/v1/map` from the browser, through the token-attaching pass-through (task 292) — the box the map file covers
 * and the zooms it holds, asked before a map is drawn: a deployment with no map file answers a refusal, and a site
 * outside the box has no map to stand on.
 *
 * **It answers the extent or `null`, never throws**, as every browser read here does.
 */
const MAP_PASS_THROUGH = '/api/v1/map';

export async function readMapExtent(input: { readonly fetch?: typeof fetch } = {}): Promise<MapExtent | null> {
  const send = input.fetch ?? fetch;
  try {
    const response = await send(MAP_PASS_THROUGH, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    return readResultObject<MapExtent>(await response.json(), MAP_PASS_THROUGH).object;
  } catch {
    return null;
  }
}

/** Where the map library asks for one tile. It fetches from a worker, which resolves no relative address. */
export const mapTileAddress = (origin: string): string => `${origin}${MAP_PASS_THROUGH}/tiles/{z}/{x}/{y}`;
