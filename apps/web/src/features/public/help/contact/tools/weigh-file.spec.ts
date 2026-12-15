// @vitest-environment node
import { SUPPORT_ATTACHMENT_KIND } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { weighFile } from './weigh-file';

/** Task 237: a chosen file is judged by its bytes, as the api judges it. */
describe('a chosen file, weighed (task 237)', () => {
  it('reads a PDF named as an image as a PDF, and keeps the file, its name and its size', async () => {
    const file = new File(['%PDF-1.7\n%%EOF\n'], 'scan.png', { type: 'image/png' });
    const held = await weighFile({ file, id: 'a' });
    expect(held).toEqual({ id: 'a', file, name: 'scan.png', size: file.size, kind: SUPPORT_ATTACHMENT_KIND.PDF });
  });

  it('reads an executable named as a PDF as no admitted kind', async () => {
    const file = new File([Uint8Array.of(0x4d, 0x5a, 0x90, 0)], 'invoice.pdf', { type: 'application/pdf' });
    expect((await weighFile({ file, id: 'b' })).kind).toBeNull();
  });
});
