import {
  readProblemDocument,
  readResultObject,
  type SubmitSupportRequest,
  type SupportRequestReceipt,
} from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';

/** The api's path, mirrored by the pass-through (AD-9). */
const REQUESTS_PATH = '/api/v1/support/requests';

/** The field a request's files travel in, as the api's parser reads them. */
const ATTACHMENTS_FIELD = 'attachments';

/**
 * S-34's send when a member attaches files (task 237; `architecture.md` §12.5.6's task-237 row (8)): **from the browser,
 * as multipart, through the token-attaching pass-through** — a Server Action reads at most a megabyte, and twenty would
 * be held in the web tier's memory on the way; the pass-through streams the body to the api as it arrived.
 *
 * **The interface's language is sent as the request's**, since the browser's own `Accept-Language` is the browser's
 * preference, not the language the reader is using — the api records it as the request's interface language and words
 * a refusal in it. The answer is read as the Server Action's is: the receipt, the api's own problem, or unreachable.
 */
export async function sendSupportRequestWithFiles(input: {
  readonly request: SubmitSupportRequest;
  readonly files: readonly File[];
  readonly locale: Locale;
  readonly fetch?: typeof fetch;
}): Promise<ApiOutcome<SupportRequestReceipt>> {
  const body = new FormData();
  for (const [field, value] of Object.entries(input.request)) {
    if (value !== undefined) body.append(field, String(value));
  }
  for (const file of input.files) body.append(ATTACHMENTS_FIELD, file, file.name);

  const send = input.fetch ?? fetch;
  let response: Response;
  try {
    // No content-type: the browser writes multipart's with its boundary.
    response = await send(REQUESTS_PATH, {
      method: 'POST',
      headers: { accept: 'application/json', 'accept-language': input.locale },
      body,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    return { status: API_OUTCOME.Unreachable };
  }

  const parsed: unknown = await response.json().catch(() => null);
  if (!response.ok) return { status: API_OUTCOME.Problem, problem: readProblemDocument(parsed, response.status) };
  try {
    const result = readResultObject<SupportRequestReceipt>(parsed, REQUESTS_PATH);
    if (typeof result.object.reference !== 'string') return { status: API_OUTCOME.Unreachable };
    return { status: API_OUTCOME.Ok, value: result.object, messages: result.messages };
  } catch {
    return { status: API_OUTCOME.Unreachable };
  }
}
