import { Logger } from '@nestjs/common';
import type { DeliverNoticeCommand } from '@api/contracts/notification-delivery.port';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import { supportMailParams } from '../domain/support-mail-params';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import { SUPPORT_TOPIC, type SupportRequest } from '../models/support-request.model';
import { SupportRequestCopyHandler } from './support-request-copy.handler';

const REQUEST: SupportRequest = {
  id: '0192f000-0000-7000-8000-000000000042',
  reference: 'SR-000042',
  sender: { accountId: null, name: 'Ion Rusu', email: 'ion@exemplu.md', organizationName: null },
  topic: SUPPORT_TOPIC.OTHER,
  question: 'Как получить счёт?',
  replyLocale: 'ru',
  moduleKey: null,
  attachments: [],
  context: { report: null, role: null, interfaceLocale: 'ru', browser: 'Firefox 144 · Linux', grantsSupportAccess: false },
};

const JOB = { jobId: 'support-request-copy/0192f000', jobName: 'support.request_copy' };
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
  return { handler: new SupportRequestCopyHandler(store, channel, delivery), delivered };
};

describe('SupportRequestCopyHandler (FR-212 behaviour 3, AC-8; task 236)', () => {
  it('mails the sender in their reply language, its Reply-To support’s, with what support’s mail is written from', async () => {
    const { handler, delivered } = handlerOver({ request: REQUEST, address: 'ajutor@easyesg.md' });
    await handler.handle(PAYLOAD, JOB as never);

    expect(delivered).toEqual([
      {
        issuanceKey: JOB.jobId,
        occurredAtMicros: PAYLOAD.occurredAtMicros,
        categoryKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY,
        recipient: { address: 'ion@exemplu.md', locale: 'ru' },
        replyTo: 'ajutor@easyesg.md',
        application: 'web',
        deepLink: '/help',
        linkPath: '/help',
        params: { ...supportMailParams(REQUEST), files: [] },
      },
    ]);
  });

  it('fails the job, to be retried, while no support address is readable to reply to', async () => {
    const { handler, delivered } = handlerOver({ request: REQUEST, address: null });
    await expect(handler.handle(PAYLOAD, JOB as never)).rejects.toThrow('No support address is in force');
    expect(delivered).toEqual([]);
  });

  it('skips a request purged before its copy went', async () => {
    const warned = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { handler, delivered } = handlerOver({ request: null, address: 'ajutor@easyesg.md' });
    await handler.handle(PAYLOAD, JOB as never);
    expect(delivered).toEqual([]);
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });

  it('refuses a row naming no request, by the job it came in', async () => {
    const { handler } = handlerOver({ request: REQUEST, address: 'ajutor@easyesg.md' });
    await expect(handler.handle({}, JOB as never)).rejects.toThrow('support.request_copy payload is missing its requestId.');
  });
});
