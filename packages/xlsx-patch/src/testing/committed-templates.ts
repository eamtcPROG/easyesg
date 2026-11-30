import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The EFRAG binaries committed under `config/efrag/`, read by the specs that hold the package to them.
 *
 * **The real files, not fixtures made to look like them.** What 45.1 claims is that *these* archives round-trip byte
 * for byte, and a hand-made zip would prove the codec handles the shape its author thought of. Shared here because
 * five specs open them, and one spelling of where they live is one place to move when `config/efrag/` does.
 */
const EFRAG = resolve(import.meta.dirname, '../../../../config/efrag');

/** The binaries a case needs by name, because it asserts something about that one file. */
export const COMMITTED_TEMPLATE = {
  V1_2_0: '1.2.0/VSME-Digital-Template-1.2.0.xlsx',
  V1_3_0: '1.3.0/VSME-Digital-Template-1.3.0.xlsx',
  SAMPLE_1_3_0: '1.3.0/VSME-Digital-Template-Sample-1.3.0.xlsx',
} as const;

/**
 * **Every binary `config/efrag/` holds, read from the directory** — `<version>/<file>.xlsx` — which is what a claim
 * "proven on every committed binary" iterates. It was `Object.values(COMMITTED_TEMPLATE)` until Stage 3's close: a
 * hand-written list, so a binary committed for a new version was proven by nothing until someone also remembered to
 * name it here, and the claim stayed true only of the files its author had in front of them.
 */
export const EVERY_COMMITTED_TEMPLATE: readonly string[] = readdirSync(EFRAG, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((version) =>
    readdirSync(resolve(EFRAG, version.name))
      .filter((file) => file.endsWith('.xlsx'))
      .map((file) => `${version.name}/${file}`),
  )
  .sort();

export const committedTemplate = (file: string): Uint8Array => new Uint8Array(readFileSync(resolve(EFRAG, file)));
