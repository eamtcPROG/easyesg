import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * `config/downloads`, as `apps/api` sees it — the working directory of every script, suite and image entrypoint, as
 * `config/efrag` is (task 234; `architecture.md` §12.5.6's task-234 row (1), (2)). One spelling, read by the kind's
 * publication rule and by the seed's storing step, so the two cannot look in different places.
 */
export const downloadsDirectory = (): string => resolve(process.cwd(), '../../config/downloads');

/** A committed file's bytes, or `null` where the directory holds no such file. */
export function committedDownload(input: { readonly directory: string; readonly file: string }): Buffer | null {
  try {
    return readFileSync(join(input.directory, input.file));
  } catch {
    return null;
  }
}

/**
 * A committed file's SHA-256, or `null` — what the kind's refusal asks of every file a payload names. Synchronous,
 * because a configuration kind's refusal is; the name is a bare file name by the reader's own rule.
 */
export function committedDownloadDigest(input: { readonly directory: string; readonly file: string }): string | null {
  const bytes = committedDownload(input);
  return bytes === null ? null : createHash('sha256').update(bytes).digest('hex');
}
