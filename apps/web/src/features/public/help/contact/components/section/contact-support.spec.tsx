import { API_OUTCOME } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readHelpArticles } from '@/server/data/help-content';
import { readOwnSupportRequests, readReaderReports, readReportFactorSet } from '@/server/data/help-work';
import { readSupportChannel } from '@/server/data/support-channel';
import type { ContactReport } from '../../tools/contact-reports';
import type { KnownReader } from '../../tools/known-reader';
import { ContactSupport } from './contact-support';

/**
 * S-34's reads and what waits on them (task 275, sub-steps 1 and 2). The parts each read their own words, which an async
 * component cannot do under a client render, so each is a stand-in here and specified on its own.
 */
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock('next-intl/server', () => ({ getTranslations: () => Promise.resolve((key: string) => key) }));
vi.mock('@/server/data/help-content', () => ({ readHelpArticles: vi.fn() }));
vi.mock('@/server/data/support-channel', () => ({ readSupportChannel: vi.fn() }));
vi.mock('@/server/data/help-work', () => ({
  readReaderReports: vi.fn(),
  readOwnSupportRequests: vi.fn(),
  readReportFactorSet: vi.fn(),
}));
vi.mock('../../../shared/help-trail', () => ({ HelpTrail: () => null }));
vi.mock('../rail/earlier-requests', () => ({ EARLIER_REQUESTS_ID: 'earlier', EarlierRequests: () => null }));
vi.mock('../rail/reply-expectation', () => ({ ReplyExpectation: () => null }));
vi.mock('../rail/urgent-advice', () => ({ UrgentAdvice: () => null }));
const formed = vi.hoisted(() => ({ reports: [] as readonly ContactReport[] }));
vi.mock('../form/contact-form', () => ({
  ContactForm: ({ reader, reports }: { reader: KnownReader | null; reports: readonly ContactReport[] }) => {
    formed.reports = reports;
    return (
      <form>
        form for {reader?.name ?? 'a visitor'} over {reports.length}
      </form>
    );
  },
}));

const readReports = vi.mocked(readReaderReports);
const readOwn = vi.mocked(readOwnSupportRequests);
const readFactorSet = vi.mocked(readReportFactorSet);

const READER: KnownReader = {
  accountId: 'a1',
  name: 'Ana Popescu',
  email: 'ana@example.md',
  organizationName: 'Lina',
  role: 'editor',
};
const aReport = (id: string) =>
  ({
    id,
    scope: 'basic',
    status: 'open',
    locked: false,
    lastActivityAt: 1,
    taxonomyVersion: '2026-05-01',
    resumeModule: 'B1',
    subject: { entityName: 'Brutăria Lina', entityStatus: 'active', fiscalYear: 2026 },
  }) as never;
const list = (items: never[]) =>
  ({ status: API_OUTCOME.Ok, value: { items, total: items.length }, messages: [] }) as never;
const never = new Promise<never>(() => undefined);

const section = (reader: Promise<KnownReader> | null) =>
  ContactSupport({ reader, locale: 'ro', searchParams: Promise.resolve({}) });

beforeEach(() => {
  vi.mocked(readSupportChannel).mockResolvedValue({ status: API_OUTCOME.Unreachable });
  vi.mocked(readHelpArticles).mockResolvedValue({ status: API_OUTCOME.Unreachable });
  readReports.mockResolvedValue(list([aReport('r1'), aReport('r2')]));
  readOwn.mockResolvedValue({ status: API_OUTCOME.Unreachable });
  readFactorSet.mockResolvedValue({ status: API_OUTCOME.Unreachable });
});
afterEach(() => vi.clearAllMocks());

describe('ContactSupport (S-34; task 275)', () => {
  it('starts its own reads while the reader’s membership is still being read', async () => {
    void section(never);
    await vi.waitFor(() => {
      expect(readSupportChannel).toHaveBeenCalledOnce();
      expect(readReports).toHaveBeenCalledOnce();
      expect(readOwn).toHaveBeenCalledOnce();
    });
  });

  it('draws the form while no report’s factor set has been read, each following on its own', async () => {
    readFactorSet.mockImplementation((reportId) =>
      reportId === 'r1'
        ? never
        : Promise.resolve({ status: API_OUTCOME.Ok, value: { label: '2026.1' }, messages: [] } as never),
    );
    render(await section(Promise.resolve(READER)));

    expect(screen.getByText('form for Ana Popescu over 2')).toBeInTheDocument();
    await expect(formed.reports[1]?.factorSet).resolves.toBe('2026.1');
  });

  it('hands on no set where a read answered none, or never answered at all', async () => {
    readFactorSet.mockImplementation((reportId) =>
      reportId === 'r1' ? Promise.reject(new Error('the stream closed')) : Promise.resolve({ status: API_OUTCOME.Unreachable }),
    );
    render(await section(Promise.resolve(READER)));

    await expect(formed.reports[0]?.factorSet).resolves.toBeNull();
    await expect(formed.reports[1]?.factorSet).resolves.toBeNull();
  });

  it('asks a visitor’s page for nothing of an account', async () => {
    render(await section(null));
    expect(screen.getByText('form for a visitor over 0')).toBeInTheDocument();
    expect(readReports).not.toHaveBeenCalled();
    expect(readOwn).not.toHaveBeenCalled();
  });
});
