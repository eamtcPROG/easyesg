import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { REPORT_STATUS } from '@easyesg/contracts';
import ro from '@/messages/ro.json';
import type { ReportRow } from '../../tools/reports';
import { ReportRowActions } from './report-row-actions';

vi.mock('@/shared/report-deletion-action', () => ({ deleteReportAction: vi.fn() }));
vi.mock('@/client/exports/save-export', () => ({ saveExport: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

const ROW: ReportRow = {
  id: 'r1',
  entityId: 'e1',
  entityName: 'Brutăria Lina SRL',
  fiscalYear: 2025,
  start: '2025-01-01',
  end: '2025-12-31',
  due: null,
  status: REPORT_STATUS.OPEN,
  scope: 'basic',
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  lastActivityAt: 1_787_000_000_000,
  validation: null,
  archived: false,
  locked: false,
  exported: false,
  migrationAwaiting: false,
  filed: null,
  resumeModule: 'B8',
};

/** A row's *Open* (task 288): every reader's, at the report's own step, and named for the report it opens. */
describe('ReportRowActions', () => {
  it('opens the report at its step, for a reader with no membership to ask, named for its entity and year', () => {
    render(
      <NextIntlClientProvider locale="ro" messages={ro}>
        <ReportRowActions row={ROW} membership={null} />
      </NextIntlClientProvider>,
    );

    const open = screen.getByRole('link', { name: 'Deschideți raportul Brutăria Lina SRL pentru 2025' });
    expect(open).toHaveAttribute('href', '/reports/r1/B8');
    expect(open).toHaveTextContent(/^Deschideți$/u);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
