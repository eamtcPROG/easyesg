import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MAX_FILES,
  type SupportAttachmentKind,
} from '@easyesg/validation';

/** Why a chosen file was not added (task 237) — the words S-34 says at the control. File-shared with the control. */
export const ATTACH_REFUSAL = {
  KIND: 'kind',
  TOO_MANY: 'tooMany',
  TOO_LARGE: 'tooLarge',
} as const;

export type AttachRefusal = (typeof ATTACH_REFUSAL)[keyof typeof ATTACH_REFUSAL];

/** A file as S-34 weighs it: its name and size, and the kind its bytes were read as — `null` for none of the eight. */
export interface WeighedFile {
  readonly name: string;
  readonly size: number;
  readonly kind: SupportAttachmentKind | null;
}

/**
 * The files S-34 holds once a choice is added to them (task 237; `design_spec.md` S-34; §12.5.6's task-237 row (4)),
 * and the first file refused with why — **each chosen file in order, added unless it is of no admitted kind, or would
 * make a sixth or take the set past 20 MB**. A refused file is named and skipped, so a later one that fits is still
 * added; the api judges the set again, by the same bounds and the same reading of the bytes.
 */
export function withChosen<T extends WeighedFile>(input: {
  readonly held: readonly T[];
  readonly chosen: readonly T[];
}): { readonly held: readonly T[]; readonly refused: { readonly name: string; readonly why: AttachRefusal } | null } {
  const held = [...input.held];
  let refused: { readonly name: string; readonly why: AttachRefusal } | null = null;
  const refuse = (name: string, why: AttachRefusal) => {
    refused ??= { name, why };
  };
  for (const file of input.chosen) {
    const total = held.reduce((sum, kept) => sum + kept.size, 0);
    if (file.kind === null) refuse(file.name, ATTACH_REFUSAL.KIND);
    else if (held.length >= SUPPORT_ATTACHMENT_MAX_FILES) refuse(file.name, ATTACH_REFUSAL.TOO_MANY);
    else if (total + file.size > SUPPORT_ATTACHMENT_MAX_BYTES) refuse(file.name, ATTACH_REFUSAL.TOO_LARGE);
    else held.push(file);
  }
  return { held, refused };
}
