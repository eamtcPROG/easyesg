'use server';

import type { BoardClient } from '@easyesg/contracts';
import { mapOutcome, type ApiOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';

/**
 * S-42's partial state (task 118.3; `design_spec.md` S-42; D-15): one client read again alone, after its read failed
 * while the others resolved — `GET /advisor/board?client=`, the same scoped query the board runs per client. **It
 * answers that client's entry** — read or unavailable again — or null where the api answered none for it, which the
 * list reads as *still missing*. Nothing to revalidate: a read changes nothing.
 */
export async function retryBoardClientAction(input: {
  readonly clientOrganizationId: string;
}): Promise<ApiOutcome<BoardClient | null>> {
  const outcome = await api.getList<BoardClient>(
    `/advisor/board?client=${encodeURIComponent(input.clientOrganizationId)}`,
  );
  return mapOutcome(outcome, (list) =>
    list.items.find((client) => client.clientOrganizationId === input.clientOrganizationId) ?? null,
  );
}
