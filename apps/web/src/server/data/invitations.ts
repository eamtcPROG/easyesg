import 'server-only';
import type { Invitation } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/**
 * The organization's outstanding invitations — S-05's attention list for an Organization Administrator (task 255),
 * as the artboard's third item draws one.
 *
 * **`GET /invitations`, not S-16's `/access`.** It carries exactly the invitations, where `/access` would need a filter
 * and the members beside them to answer the same question. A lapsed invitation is listed too, since it is what holds
 * the address; the attention item says it lapsed.
 *
 * **The first hundred, in the order they were sent** (task 54.2; `architecture.md` §12.5.6's task-54.2 row (1)): the
 * collection is paged since no plan need bound it, and a hundred is the api's largest page. An organization with more
 * outstanding invitations than that is past the scale envelope's ~1.5 people an organization, and S-16 lists them all.
 *
 * **`null` where the read failed**, never an empty list: *nobody is waiting to join* and *we could not tell* are
 * different answers, and the attention region says the second rather than drawing the first. The caller asks only
 * for an administrator — the api answers anyone else `insufficient-role` — so a refusal here is a failure like any
 * other rather than a state to draw.
 */
/** The api's largest page (`MAX_ON_PAGE`), and the most S-05's attention list reads. */
const OUTSTANDING_SHOWN = 100;

export async function readOutstandingInvitations(): Promise<readonly Invitation[] | null> {
  const read = await api.getList<Invitation>('/invitations', { onpage: OUTSTANDING_SHOWN });
  return read.status === API_OUTCOME.Ok ? read.value.items : null;
}
