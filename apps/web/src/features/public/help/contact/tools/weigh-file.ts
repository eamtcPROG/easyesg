import { supportAttachmentKindOf } from '@easyesg/validation';
import type { WeighedFile } from './contact-files';

/** A file S-34 holds for sending (task 237): the browser's own file, weighed, under an id its row is keyed by. */
export interface HeldFile extends WeighedFile {
  readonly id: string;
  readonly file: File;
}

/**
 * A chosen file weighed as the api will weigh it (task 237; §12.5.6's task-237 row (4)) — **its kind read from its
 * bytes**, never the type the system's dialogue declared, so S-34 refuses at the control what the api would refuse after
 * the upload. The whole file is read: an XLSX names its workbook in the ZIP's directory, which sits at the end.
 */
export async function weighFile(input: { readonly file: File; readonly id: string }): Promise<HeldFile> {
  const { file, id } = input;
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { id, file, name: file.name, size: file.size, kind: supportAttachmentKindOf({ bytes, name: file.name }) };
}
