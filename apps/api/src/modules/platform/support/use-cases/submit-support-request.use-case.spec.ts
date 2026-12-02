import { SUPPORT_TOPIC } from '../models/support-request.model';
import type { SupportRequestStore, SupportRequestSubmission } from '../interfaces/support-request-store.interface';
import type { MeteredOrganizationAction, MeteringStream } from '@api/contracts/metering.port';
import type { ReportContext, ReportContexts } from '@api/contracts/report-context.port';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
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

const submitting = (store: SupportRequestStore, address: string | null = 'ajutor@easyesg.md') => {
  const { metered, metering } = meteringRecording();
  return { metered, use: new SubmitSupportRequest(store, channelAt(address), () => NOW, taxonomy, metering, reports) };
};

const command = (change: Partial<SubmitSupportRequestCommand> = {}): SubmitSupportRequestCommand => ({
  accountId: null,
  organizationId: null,
  visitor: { name: 'Ion Rusu', email: 'Ion@Rusu.md' },
  topic: SUPPORT_TOPIC.EXPORTS,
  question: 'Raportul nu se descarcă.',
  replyLocale: 'ro',
  moduleKey: null,
  reportId: null,
  role: null,
  interfaceLocale: 'en',
  browser: 'Firefox 144 · Linux',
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
        context: { report: null, role: null, interfaceLocale: 'en', browser: 'Firefox 144 · Linux' },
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
});
