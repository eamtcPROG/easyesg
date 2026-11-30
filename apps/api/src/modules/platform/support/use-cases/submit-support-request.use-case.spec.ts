import { SUPPORT_TOPIC } from '../models/support-request.model';
import type { SupportRequestStore, SupportRequestSubmission } from '../interfaces/support-request-store.interface';
import type { MeteredOrganizationAction, MeteringStream } from '@api/contracts/metering.port';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import {
  SupportChannelUnavailableError,
  SupportModuleUnknownError,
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

const submitting = (store: SupportRequestStore, address: string | null = 'ajutor@easyesg.md') => {
  const { metered, metering } = meteringRecording();
  return { metered, use: new SubmitSupportRequest(store, channelAt(address), () => NOW, taxonomy, metering) };
};

const command = (change: Partial<SubmitSupportRequestCommand> = {}): SubmitSupportRequestCommand => ({
  accountId: null,
  organizationId: null,
  visitor: { name: 'Ion Rusu', email: 'Ion@Rusu.md' },
  topic: SUPPORT_TOPIC.EXPORTS,
  question: 'Raportul nu se descarcă.',
  replyLocale: 'ro',
  moduleKey: null,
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
});
