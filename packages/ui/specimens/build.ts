import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

/** A built page: its files by the path each is served at. */
export type SpecimenFiles = ReadonlyMap<string, { readonly body: string | Uint8Array; readonly contentType: string }>;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
};

/**
 * The specimen page, bundled in memory (task 286): the components' own sources through the bundler `apps/admin` ships
 * with, and **nothing written to disk**, so no run can read what an earlier one left (root `CLAUDE.md`, "a gate must not
 * depend on state a previous command left behind"). It is a page of its own and no build of either application.
 */
export async function buildSpecimens(): Promise<SpecimenFiles> {
  const result = await build({
    configFile: false,
    root: fileURLToPath(new URL('.', import.meta.url)),
    logLevel: 'error',
    plugins: [react()],
    build: { write: false },
  });
  const outputs = Array.isArray(result) ? result : [result];

  return new Map(
    outputs
      .flatMap((built) => ('output' in built ? built.output : []))
      .map((file) => [
        `/${file.fileName}`,
        {
          body: 'code' in file ? file.code : file.source,
          contentType: CONTENT_TYPES[file.fileName.split('.').at(-1) ?? ''] ?? 'application/octet-stream',
        },
      ]),
  );
}
