/**
 * The request a support job is about (tasks 77, 236): both mails' outbox rows carry its id alone. **Validates rather
 * than asserts** — a malformed row must fail visibly, the tenant handlers' reason — and names the job it failed in.
 */
export const requestIdOf = (payload: Record<string, unknown>, jobName: string): string => {
  if (typeof payload.requestId !== 'string') throw new Error(`${jobName} payload is missing its requestId.`);
  return payload.requestId;
};
