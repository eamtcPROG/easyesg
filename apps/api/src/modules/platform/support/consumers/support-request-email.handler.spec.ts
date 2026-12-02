import { Logger } from '@nestjs/common';
import type { DeliverNoticeCommand } from '@api/contracts/notification-delivery.port';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import { SUPPORT_TOPIC, type SupportRequest } from '../models/support-request.model';
import { SupportRequestEmailHandler } from './support-request-email.handler';

const REQUEST: SupportRequest = {
  id: '0192f000-0000-7000-8000-000000000042',
  reference: 'SR-000042',
  sender: { accountId: 'account-1', name: 'Ana Ceban', email: 'ana@lina.md', organizationName: 'Grupul Lina' },
  topic: SUPPORT_TOPIC.REPORTING,
  question: 'Ce cifră introduc în B3?',
  replyLocale: 'ru',
  moduleKey: 'B3',
  attachments: [],
  context: {
    report: {
      reportId: '0192f000-0000-7000-8000-0000000000aa',
      entityName: 'Brutăria Lina SRL',
      fiscalYear: 2026,
      taxonomyVersion: '2026-05-01',
      factorSet: 'MD 2026 · revision 2',
    },
    role: 'editor',
    interfaceLocale: 'en',
    browser: 'Chrome 141 · Windows',
    grantsSupportAccess: false,
  },
};

const JOB = { jobId: 'support-request/0192f000', jobName: 'support.request_received' };
const PAYLOAD = { requestId: REQUEST.id, occurredAtMicros: 1_793_577_600_000_000 };

const handlerOver = (input: { readonly request: SupportRequest | null; readonly address: string | null }) => {
  const delivered: DeliverNoticeCommand[] = [];
  const store = { read: () => Promise.resolve(input.request) } as unknown as SupportRequestStore;
  const channel = { inForce: () => (input.address === null ? null : { address: input.address }) };
  const delivery = {
    deliver: (command: DeliverNoticeCommand) => {
      delivered.push(command);
      return Promise.resolve();
    },
  };
  const links = { sign: ({ attachmentId, expiresAt }: { attachmentId: string; expiresAt: number }) => `${attachmentId}.${expiresAt}`, read: () => null };
  const config = { get: () => ({ publicUrl: 'https://app.easyesg.md' }) } as never;
  const now = () => new Date(1_793_577_600_000);
  return { handler: new SupportRequestEmailHandler(store, channel, delivery, links, now, config), delivered };
};

describe('SupportRequestEmailHandler (FR-212 behaviour 3; task 77)', () => {
  it('delivers the request to the support address in Romanian, its Reply-To the reader’s address', async () => {
    const { handler, delivered } = handlerOver({ request: REQUEST, address: 'ajutor@easyesg.md' });
    await handler.handle(PAYLOAD, JOB as never);

    expect(delivered).toEqual([
      expect.objectContaining({
        issuanceKey: JOB.jobId,
        categoryKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST,
        recipient: { address: 'ajutor@easyesg.md', locale: 'ro' },
        replyTo: 'ana@lina.md',
        params: {
          reference: 'SR-000042',
          senderName: 'Ana Ceban',
          senderEmail: 'ana@lina.md',
          senderOrigin: 'organization',
          organizationName: 'Grupul Lina',
          topic: 'reporting',
          replyLocale: 'ru',
          question: 'Ce cifră introduc în B3?',
          module: 'B3',
          reportNamed: 'yes',
          reportEntity: 'Brutăria Lina SRL',
          reportYear: '2026',
          taxonomyVersion: '2026-05-01',
          factorSet: 'MD 2026 · revision 2',
          role: 'editor',
          interfaceLocale: 'en',
          browser: 'Chrome 141 · Windows',
          supportAccess: 'none',
        },
        secretParams: { files: [] },
      }),
    ]);
  });

  // Task 237: a clean file is linked by an address signed for it and seven days; a refused one is named, unlinked.
  it('links each clean file for seven days, and names a refused one without a link', async () => {
    const { handler, delivered } = handlerOver({
      request: {
        ...REQUEST,
        attachments: [
          { id: 'file-1', name: 'factura.pdf', kind: 'pdf', byteSize: 2048, verdict: 'clean' },
          { id: 'file-2', name: 'macro.xls', kind: 'xls', byteSize: 3 * 1024 * 1024, verdict: 'infected' },
        ],
      },
      address: 'ajutor@easyesg.md',
    });
    await handler.handle(PAYLOAD, JOB as never);

    const sevenDaysLater = 1_793_577_600_000 + 7 * 24 * 60 * 60 * 1000;
    expect(delivered[0].secretParams).toEqual({
      files: [
        {
          state: 'clean',
          name: 'factura.pdf',
          amount: 2,
          unit: 'kb',
          link: `https://app.easyesg.md/mail/attachment/file-1.${sevenDaysLater}`,
        },
        { state: 'infected', name: 'macro.xls', amount: 3, unit: 'mb' },
      ],
    });
    expect(JSON.stringify(delivered[0].params)).not.toContain('mail/attachment');
  });

  it('fails the job, to be retried, while no support address is readable', async () => {
    const { handler, delivered } = handlerOver({ request: REQUEST, address: null });
    await expect(handler.handle(PAYLOAD, JOB as never)).rejects.toThrow('No support address is in force');
    expect(delivered).toEqual([]);
  });

  it('skips a request purged before its mail went', async () => {
    const warned = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { handler, delivered } = handlerOver({ request: null, address: 'ajutor@easyesg.md' });
    await handler.handle(PAYLOAD, JOB as never);
    expect(delivered).toEqual([]);
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });
});
