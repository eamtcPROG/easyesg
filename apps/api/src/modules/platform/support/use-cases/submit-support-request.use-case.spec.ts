import { SUPPORT_TOPIC } from '../models/support-request.model';
import type { SupportRequestStore, SupportRequestSubmission } from '../interfaces/support-request-store.interface';
import type { MeteredOrganizationAction, MeteringStream } from '@api/contracts/metering.port';
import type { ReportContext, ReportContexts } from '@api/contracts/report-context.port';
import type { SupportAccessGrants } from '@api/contracts/support-access-grants.port';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  SupportAttachmentRefusedError,
  SupportAttachmentsNotAdmittedError,
  SupportAttachmentsTooLargeError,
  SupportAttachmentsTooManyError,
  SupportAccessNotAdministratorError,
  SupportAccessWithoutReportError,
  SupportChannelUnavailableError,
  SupportModuleUnknownError,
  SupportReportUnknownError,
  SupportRequestThrottledError,
  SupportSenderRequiredError,
} from '../errors/support.errors';
import { SubmitSupportRequest, type SubmitSupportRequestCommand } from './submit-support-request.use-case';

const ACCOUNT = '0192f000-0000-7000-8000-000000000001';
const NOW = new Date('2026-10-30T12:00:00Z');

/** The store's request-tier half, recording what it was asked and answering a window of `admitted`. */
const storeAdmitting = (admitted = true) => {
  const submitted: SupportRequestSubmission[] = [];
  const store: Pick<SupportRequestStore, 'senderOf' | 'submit'> = {
    senderOf: ({ accountId, organizationId }) =>
      Promise.resolve(
        accountId === ACCOUNT
          ? { accountId, name: 'Ana Ceban', email: 'ana@lina.md', organizationName: organizationId ? 'Grupul Lina' : null }
          : null,
      ),
    submit: (submission) => {
      if (!admitted) return Promise.resolve(null);
      submitted.push(submission);
      return Promise.resolve({ reference: 'SR-000042' });
    },
  };
  return { store: store as SupportRequestStore, submitted };
};

const channelAt = (address: string | null) => ({ inForce: () => (address === null ? null : { address }) });

/** One registered version holding B1 … B11 and C1 … C9, as the seed does. */
const taxonomy = {
  registeredVersions: () => ['2026-05-01'],
  taxonomy: () => ({
    modules: [...Array.from({ length: 11 }, (_, i) => `B${i + 1}`), ...Array.from({ length: 9 }, (_, i) => `C${i + 1}`)],
  }),
} as unknown as TaxonomyRegistry;

const meteringRecording = () => {
  const metered: MeteredOrganizationAction[] = [];
  const metering: MeteringStream = {
    record: () => Promise.reject(new Error('A support request names no report')),
    recordForOrganization: (event) => Promise.resolve(void metered.push(event)),
  };
  return { metered, metering };
};

const REPORT = '0192f000-0000-7000-8000-0000000000aa';

/** The bound organization's one readable report, as `REPORT_CONTEXTS` would read it; anything else reads as none. */
const LINA_2026: ReportContext = {
  reportId: REPORT,
  entityName: 'Brutăria Lina SRL',
  fiscalYear: 2026,
  taxonomyVersion: '2026-05-01',
  factorSet: '2026.1',
};

const reportsAsked: string[] = [];
const reports: ReportContexts = {
  find: ({ reportId }) => {
    reportsAsked.push(reportId);
    return Promise.resolve(reportId === REPORT ? LINA_2026 : null);
  },
};

/** Object storage as the request tier reaches it, remembering what is kept — the keys put and not since removed. */
const storageRecording = (failPut = false) => {
  const kept = new Map<string, string>();
  const files = {
    put: ({ key, contentType }: { key: string; contentType: string }) =>
      failPut ? Promise.reject(new Error('storage down')) : Promise.resolve(void kept.set(key, contentType)),
    remove: ({ key }: { key: string }) => Promise.resolve(void kept.delete(key)),
  };
  return { kept, files };
};

const submitting = (
  store: SupportRequestStore,
  address: string | null = 'ajutor@easyesg.md',
  storage: ReturnType<typeof storageRecording> = storageRecording(),
) => {
  const { metered, metering } = meteringRecording();
  const granted: Parameters<SupportAccessGrants['grantWithRequest']>[0][] = [];
  const grants: SupportAccessGrants = { grantWithRequest: (grant) => Promise.resolve(void granted.push(grant)) };
  let id = 0;
  return {
    metered,
    granted,
    kept: storage.kept,
    use: new SubmitSupportRequest(
      store,
      channelAt(address),
      () => NOW,
      taxonomy,
      metering,
      reports,
      storage.files,
      () => {
        id += 1;
        return `file-${id}`;
      },
      grants,
    ),
  };
};

const PDF = Buffer.from('%PDF-1.7\n');
const CSV = Buffer.from('luna;kWh\n');

const command = (change: Partial<SubmitSupportRequestCommand> = {}): SubmitSupportRequestCommand => ({
  accountId: null,
  organizationId: null,
  visitor: { name: 'Ion Rusu', email: 'Ion@Rusu.md' },
  topic: SUPPORT_TOPIC.EXPORTS,
  question: 'Raportul nu se descarcă.',
  replyLocale: 'ro',
  moduleKey: null,
  reportId: null,
  grantSupportAccess: false,
  role: null,
  interfaceLocale: 'en',
  browser: 'Firefox 144 · Linux',
  attachments: [],
  ...change,
});

describe('SubmitSupportRequest (UC-182, FR-212; task 77)', () => {
  it('records a visitor’s request under the name and address they gave, its window keyed by the address', async () => {
    const { store, submitted } = storeAdmitting();
    const use = submitting(store).use;

    await expect(use.execute(command())).resolves.toEqual({ reference: 'SR-000042' });
    expect(submitted).toEqual([
      {
        throttleKey: 'support-request:address/ion@rusu.md',
        now: NOW,
        sender: { accountId: null, name: 'Ion Rusu', email: 'Ion@Rusu.md', organizationName: null },
        topic: SUPPORT_TOPIC.EXPORTS,
        question: 'Raportul nu se descarcă.',
        replyLocale: 'ro',
        moduleKey: null,
        // A visitor names no report and holds no role; the interface's language and the browser travel all the same.
        context: {
          report: null,
          role: null,
          interfaceLocale: 'en',
          browser: 'Firefox 144 · Linux',
          grantsSupportAccess: false,
        },
        attachments: [],
      },
    ]);
  });

  it('names a signed-in reader by the account and its organization, whatever the body says (UX-109)', async () => {
    const { store, submitted } = storeAdmitting();
    const use = submitting(store).use;

    await use.execute(command({ accountId: ACCOUNT, organizationId: 'org', visitor: { name: 'Someone else' } }));
    expect(submitted[0]).toMatchObject({
      throttleKey: `support-request:account/${ACCOUNT}`,
      sender: { accountId: ACCOUNT, name: 'Ana Ceban', email: 'ana@lina.md', organizationName: 'Grupul Lina' },
    });
  });

  it.each([[{}], [{ name: 'Ion Rusu' }], [{ email: 'ion@rusu.md' }], [{ name: '', email: 'ion@rusu.md' }]])(
    'refuses a visitor who gave %j',
    async (visitor) => {
      const { store, submitted } = storeAdmitting();
      const use = submitting(store).use;
      await expect(use.execute(command({ visitor }))).rejects.toThrow(SupportSenderRequiredError);
      expect(submitted).toEqual([]);
    },
  );

  it('refuses before recording anything when no support address is readable', async () => {
    const { store, submitted } = storeAdmitting();
    const use = submitting(store, null).use;
    await expect(use.execute(command())).rejects.toThrow(SupportChannelUnavailableError);
    expect(submitted).toEqual([]);
  });

  it('refuses a request the sender’s window does not admit', async () => {
    const { store } = storeAdmitting(false);
    const use = submitting(store).use;
    await expect(use.execute(command())).rejects.toThrow(SupportRequestThrottledError);
  });
  it('records the module a member names, and meters the request with it for the bound organization (task 69.5)', async () => {
    const { store, submitted } = storeAdmitting();
    const { use, metered } = submitting(store);
    await use.execute(command({ accountId: ACCOUNT, organizationId: 'org', moduleKey: 'B3' }));
    expect(submitted[0]?.moduleKey).toBe('B3');
    expect(metered).toEqual([
      { action: 'support.request_received', subjectId: 'SR-000042', actorId: ACCOUNT, moduleKey: 'B3' },
    ]);
  });

  it('ignores a visitor’s module, and meters no request outside an organization', async () => {
    const { store, submitted } = storeAdmitting();
    const { use, metered } = submitting(store);
    await use.execute(command({ moduleKey: 'B3' }));
    expect(submitted[0]?.moduleKey).toBeNull();
    expect(metered).toEqual([]);
  });

  it('refuses a module no registered version has, recording nothing', async () => {
    const { store, submitted } = storeAdmitting();
    const { use, metered } = submitting(store);
    await expect(use.execute(command({ accountId: ACCOUNT, organizationId: 'org', moduleKey: 'B12' }))).rejects.toThrow(
      SupportModuleUnknownError,
    );
    expect(submitted).toEqual([]);
    expect(metered).toEqual([]);
  });

  describe('what travels with it (task 236; §12.5.6’s task-236 row (1) … (3))', () => {
    const member = (change: Partial<SubmitSupportRequestCommand> = {}) =>
      command({ accountId: ACCOUNT, organizationId: 'org', role: MEMBERSHIP_ROLE.EDITOR, ...change });

    it('records a member’s report as the bound organization reads it, with their role, language and browser', async () => {
      const { store, submitted } = storeAdmitting();
      await submitting(store).use.execute(member({ reportId: REPORT, moduleKey: 'B3' }));
      expect(submitted[0]?.context).toEqual({
        report: LINA_2026,
        role: 'editor',
        interfaceLocale: 'en',
        browser: 'Firefox 144 · Linux',
        grantsSupportAccess: false,
      });
    });

    it('refuses a report the bound organization cannot read, recording and metering nothing', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, metered } = submitting(store);
      await expect(use.execute(member({ reportId: '0192f000-0000-7000-8000-0000000000bb' }))).rejects.toThrow(
        SupportReportUnknownError,
      );
      expect(submitted).toEqual([]);
      expect(metered).toEqual([]);
    });

    it('refuses a report from a reader of no organization without reading it, since no tenant is bound', async () => {
      const { store, submitted } = storeAdmitting();
      reportsAsked.length = 0;
      await expect(submitting(store).use.execute(member({ organizationId: null, reportId: REPORT }))).rejects.toThrow(
        SupportReportUnknownError,
      );
      expect(reportsAsked).toEqual([]);
      expect(submitted).toEqual([]);
    });

    it('ignores a visitor’s report and role, reading nothing', async () => {
      const { store, submitted } = storeAdmitting();
      reportsAsked.length = 0;
      await submitting(store).use.execute(command({ reportId: REPORT, role: MEMBERSHIP_ROLE.EDITOR }));
      expect(reportsAsked).toEqual([]);
      expect(submitted[0]?.context).toMatchObject({ report: null, role: null });
    });

    it('records no role for a reader of no organization', async () => {
      const { store, submitted } = storeAdmitting();
      await submitting(store).use.execute(member({ organizationId: null }));
      expect(submitted[0]?.context).toMatchObject({ report: null, role: null });
    });
  });

  // Task 238 (§12.5.6's task-238 row (5), (6)): read-only access to the named report, given as the request is sent.
  describe('support access given with the request (task 238)', () => {
    const administrator = (change: Partial<SubmitSupportRequestCommand> = {}) =>
      command({
        accountId: ACCOUNT,
        organizationId: 'org',
        role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
        reportId: REPORT,
        grantSupportAccess: true,
        ...change,
      });

    it('records the request saying so, then grants the named report under its reference', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, granted } = submitting(store);
      await use.execute(administrator());
      expect(submitted[0]?.context).toMatchObject({ report: LINA_2026, grantsSupportAccess: true });
      expect(granted).toEqual([
        { organizationId: 'org', ticketReference: 'SR-000042', reportId: REPORT, memberId: ACCOUNT, at: NOW },
      ]);
    });

    it('refuses an editor or viewer, recording and granting nothing', async () => {
      for (const role of [MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER]) {
        const { store, submitted } = storeAdmitting();
        const { use, granted } = submitting(store);
        await expect(use.execute(administrator({ role }))).rejects.toBeInstanceOf(SupportAccessNotAdministratorError);
        expect(submitted).toEqual([]);
        expect(granted).toEqual([]);
      }
    });

    it('refuses a grant that names no report', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, granted } = submitting(store);
      await expect(use.execute(administrator({ reportId: null }))).rejects.toBeInstanceOf(
        SupportAccessWithoutReportError,
      );
      expect(submitted).toEqual([]);
      expect(granted).toEqual([]);
    });

    it('grants nothing when the window refuses the request', async () => {
      const { store } = storeAdmitting(false);
      const { use, granted } = submitting(store);
      await expect(use.execute(administrator())).rejects.toBeInstanceOf(SupportRequestThrottledError);
      expect(granted).toEqual([]);
    });

    it('ignores the switch from a visitor, granting nothing', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, granted } = submitting(store);
      await use.execute(command({ grantSupportAccess: true, reportId: REPORT }));
      expect(submitted[0]?.context.grantsSupportAccess).toBe(false);
      expect(granted).toEqual([]);
    });
  });

  // Task 237 (§12.5.6's task-237 row (2), (4), (8)): a member's files, judged by their bytes, stored before the record.
  describe('a member’s files (task 237)', () => {
    const memberWith = (attachments: SubmitSupportRequestCommand['attachments']) =>
      command({ accountId: ACCOUNT, organizationId: 'org-1', role: MEMBERSHIP_ROLE.EDITOR, attachments });

    it('stores each file under the id its row names, as the kind its bytes are, and records them in order', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, kept } = submitting(store);
      await use.execute(memberWith([{ name: ' factura.pdf ', body: PDF }, { name: 'consum.csv', body: CSV }]));

      expect(submitted[0]?.attachments).toEqual([
        { id: 'file-1', name: 'factura.pdf', kind: 'pdf', byteSize: PDF.length },
        { id: 'file-2', name: 'consum.csv', kind: 'csv', byteSize: CSV.length },
      ]);
      expect([...kept.entries()]).toEqual([
        ['support-attachments/file-1', 'application/pdf'],
        ['support-attachments/file-2', 'text/csv'],
      ]);
    });

    it('refuses a visitor’s file, storing and recording nothing', async () => {
      const { store, submitted } = storeAdmitting();
      const { use, kept } = submitting(store);
      await expect(use.execute(command({ attachments: [{ name: 'a.pdf', body: PDF }] }))).rejects.toBeInstanceOf(
        SupportAttachmentsNotAdmittedError,
      );
      expect(submitted).toEqual([]);
      expect(kept.size).toBe(0);
    });

    it('refuses a sixth file, and files past 20 MB together', async () => {
      const { store } = storeAdmitting();
      const { use, kept } = submitting(store);
      const six = Array.from({ length: 6 }, () => ({ name: 'a.pdf', body: PDF }));
      await expect(use.execute(memberWith(six))).rejects.toBeInstanceOf(SupportAttachmentsTooManyError);
      const large = Buffer.concat([PDF, Buffer.alloc(20 * 1024 * 1024)]);
      await expect(use.execute(memberWith([{ name: 'a.pdf', body: large }]))).rejects.toBeInstanceOf(
        SupportAttachmentsTooLargeError,
      );
      expect(kept.size).toBe(0);
    });

    it('refuses a file of no admitted kind, naming it as the reader did, before storing any', async () => {
      const { store } = storeAdmitting();
      const { use, kept } = submitting(store);
      const refusal = use.execute(
        memberWith([{ name: 'factura.pdf', body: PDF }, { name: 'factura.exe', body: Buffer.from('MZ\u0090') }]),
      );
      await expect(refusal).rejects.toBeInstanceOf(SupportAttachmentRefusedError);
      await expect(refusal).rejects.toMatchObject({ params: { fileName: 'factura.exe' } });
      expect(kept.size).toBe(0);
    });

    it('removes what it stored when the window refuses the request', async () => {
      const { store } = storeAdmitting(false);
      const { use, kept } = submitting(store);
      await expect(use.execute(memberWith([{ name: 'factura.pdf', body: PDF }]))).rejects.toBeInstanceOf(
        SupportRequestThrottledError,
      );
      expect(kept.size).toBe(0);
    });

    it('removes what it stored when the record fails, and records nothing when storing fails', async () => {
      const failing = { ...storeAdmitting().store, submit: () => Promise.reject(new Error('database down')) };
      const { use, kept } = submitting(failing);
      await expect(use.execute(memberWith([{ name: 'factura.pdf', body: PDF }]))).rejects.toThrow('database down');
      expect(kept.size).toBe(0);

      const { store, submitted } = storeAdmitting();
      const broken = submitting(store, 'ajutor@easyesg.md', storageRecording(true));
      await expect(broken.use.execute(memberWith([{ name: 'factura.pdf', body: PDF }]))).rejects.toThrow('storage down');
      expect(submitted).toEqual([]);
    });
  });
});
