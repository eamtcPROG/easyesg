import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SUPPORT_ATTACHMENTS_REFUSAL,
  SUPPORT_ATTACHMENT_KIND,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MAX_FILES,
  supportAttachmentKindOf,
  supportAttachmentSize,
  supportAttachmentsRefusal,
} from './support-attachment';

const bytes = (...parts: (string | number[])[]): Uint8Array =>
  Uint8Array.from(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part)));

const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE2 = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
/** A ZIP local header's 26 bytes after the signature, so `mimetype` starts at offset 30 as an ODS stores it. */
const LOCAL_HEADER_REST = new Array<number>(26).fill(0);

/** One of the repository's own published files, a real instance of its kind. */
const published = (name: string): Uint8Array => readFileSync(resolve(__dirname, '../../../config/downloads', name));
/** EFRAG's own workbook, which stays committed now that the energy worksheet is derived (task 266). */
const efragWorkbook = (): Uint8Array => readFileSync(resolve(__dirname, '../../../config/efrag/1.3.0/VSME-Digital-Template-1.3.0.xlsx'));

/**
 * Which kind a file is (task 237; §12.5.6's task-237 row (4)). The api judges an upload by it and S-34 a chosen file,
 * so a case pinned here holds at both sites.
 */
describe('a support attachment’s kind (task 237)', () => {
  it('reads a PDF, a PNG, a JPEG and a WebP by their signatures, whatever they are named', () => {
    expect(supportAttachmentKindOf({ bytes: bytes('%PDF-1.7\n'), name: 'scan.png' })).toBe(SUPPORT_ATTACHMENT_KIND.PDF);
    expect(supportAttachmentKindOf({ bytes: bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a]), name: 'a' })).toBe(
      SUPPORT_ATTACHMENT_KIND.PNG,
    );
    expect(supportAttachmentKindOf({ bytes: bytes([0xff, 0xd8, 0xff, 0xe0]), name: 'a.pdf' })).toBe(SUPPORT_ATTACHMENT_KIND.JPEG);
    expect(supportAttachmentKindOf({ bytes: bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '), name: 'a' })).toBe(SUPPORT_ATTACHMENT_KIND.WEBP);
  });

  it('finds a PDF header anywhere in the first kilobyte, as readers do, and not past it', () => {
    const padding = (length: number) => new Array<number>(length).fill(0x20);
    expect(supportAttachmentKindOf({ bytes: bytes(padding(1000), '%PDF-1.4'), name: 'a.pdf' })).toBe(SUPPORT_ATTACHMENT_KIND.PDF);
    expect(supportAttachmentKindOf({ bytes: bytes(padding(1100), '%PDF-1.4'), name: 'a.pdf' })).toBeNull();
  });

  it('reads the published PDFs and workbooks as what they are', () => {
    expect(supportAttachmentKindOf({ bytes: published('data-checklist.en.pdf'), name: 'x' })).toBe(SUPPORT_ATTACHMENT_KIND.PDF);
    expect(supportAttachmentKindOf({ bytes: efragWorkbook(), name: 'x' })).toBe(SUPPORT_ATTACHMENT_KIND.XLSX);
  });

  it('tells an XLSX from an ODS by the ZIP’s contents, and refuses any other ZIP', () => {
    expect(
      supportAttachmentKindOf({
        bytes: bytes(ZIP, LOCAL_HEADER_REST, 'mimetypeapplication/vnd.oasis.opendocument.spreadsheet'),
        name: 'a.xlsx',
      }),
    ).toBe(SUPPORT_ATTACHMENT_KIND.ODS);
    // A text document's ODF type is not a spreadsheet's.
    expect(
      supportAttachmentKindOf({ bytes: bytes(ZIP, LOCAL_HEADER_REST, 'mimetypeapplication/vnd.oasis.opendocument.text'), name: 'a.ods' }),
    ).toBeNull();
    expect(supportAttachmentKindOf({ bytes: bytes(ZIP, 'word/document.xml'), name: 'a.xlsx' })).toBeNull();
  });

  it('takes an OLE2 file as an XLS only when it is named so, since a Word file shares the container', () => {
    expect(supportAttachmentKindOf({ bytes: bytes(OLE2), name: 'Bilant.XLS' })).toBe(SUPPORT_ATTACHMENT_KIND.XLS);
    expect(supportAttachmentKindOf({ bytes: bytes(OLE2), name: 'contract.doc' })).toBeNull();
  });

  it('takes text named .csv as a CSV, and nothing holding a NUL byte', () => {
    expect(supportAttachmentKindOf({ bytes: bytes('luna;kWh\nianuarie;1200\n'), name: 'consum.csv' })).toBe(
      SUPPORT_ATTACHMENT_KIND.CSV,
    );
    expect(supportAttachmentKindOf({ bytes: bytes('MZ', [0], 'binary'), name: 'consum.csv' })).toBeNull();
    expect(supportAttachmentKindOf({ bytes: bytes('luna;kWh\n'), name: 'consum.txt' })).toBeNull();
  });

  it('refuses an empty file and an executable, whatever they are named', () => {
    expect(supportAttachmentKindOf({ bytes: new Uint8Array(0), name: 'a.pdf' })).toBeNull();
    expect(supportAttachmentKindOf({ bytes: bytes('MZ', [0x90, 0]), name: 'invoice.pdf' })).toBeNull();
  });
});

describe('the files a request may carry together (task 237)', () => {
  it('admits five files of exactly 20 MB together', () => {
    const fifth = SUPPORT_ATTACHMENT_MAX_BYTES / SUPPORT_ATTACHMENT_MAX_FILES;
    expect(supportAttachmentsRefusal(new Array<number>(SUPPORT_ATTACHMENT_MAX_FILES).fill(fifth))).toBeNull();
    expect(SUPPORT_ATTACHMENT_MAX_FILES).toBe(5);
    expect(SUPPORT_ATTACHMENT_MAX_BYTES).toBe(20 * 1024 * 1024);
  });

  it('refuses a sixth file, and one byte past 20 MB', () => {
    expect(supportAttachmentsRefusal([1, 1, 1, 1, 1, 1])).toBe(SUPPORT_ATTACHMENTS_REFUSAL.TOO_MANY);
    expect(supportAttachmentsRefusal([SUPPORT_ATTACHMENT_MAX_BYTES, 1])).toBe(SUPPORT_ATTACHMENTS_REFUSAL.TOO_LARGE);
  });
});

describe('a file’s size as a person reads it (task 237)', () => {
  it('words it in whole kilobytes below a megabyte, never zero, and megabytes to one decimal above', () => {
    expect(supportAttachmentSize(1)).toEqual({ amount: 1, unit: 'kb' });
    expect(supportAttachmentSize(1025)).toEqual({ amount: 2, unit: 'kb' });
    expect(supportAttachmentSize(1024 * 1024 - 1)).toEqual({ amount: 1024, unit: 'kb' });
    expect(supportAttachmentSize(1024 * 1024)).toEqual({ amount: 1, unit: 'mb' });
    expect(supportAttachmentSize(1.55 * 1024 * 1024)).toEqual({ amount: 1.6, unit: 'mb' });
    expect(supportAttachmentSize(SUPPORT_ATTACHMENT_MAX_BYTES)).toEqual({ amount: 20, unit: 'mb' });
  });
});
