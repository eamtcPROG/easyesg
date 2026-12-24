import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import {
  ACTING_ROLE,
  MEMBERSHIP_ROLE,
  ORGANIZATION_TYPE,
  REPORT_STATUS,
  type AccountMembership,
  type ActingRole,
} from '@easyesg/contracts';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import type { ReportRow } from '../../tools/reports';
import { ReportRowMenu } from './report-row-menu';

const { saveExport } = vi.hoisted(() => ({ saveExport: vi.fn() }));
vi.mock('@/shared/report-deletion-action', () => ({ deleteReportAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/client/exports/save-export', () => ({ saveExport }));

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

const REPORTS = ro.organization.reports;
const FILED: ReportRow = {
  ...ROW,
  status: REPORT_STATUS.FILED,
  exported: true,
  migrationAwaiting: false,
  filed: { filedOn: { date: '2026-05-19', timezone: 'Europe/Chisinau' }, files: 2, latestExportId: 'x2' },
};

const holding = (role: ActingRole): AccountMembership => ({
  id: 'membership-1',
  organizationId: 'organization-1',
  organizationName: 'Brutăria Lina SRL',
  organizationType: ORGANIZATION_TYPE.DIRECT_SME,
  role,
  joinedAt: 1,
  active: true,
  firms: [],
});

const draw = (input: { row: ReportRow; role: ActingRole }) =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      <ReportRowMenu row={input.row} membership={holding(input.role)} />
    </NextIntlClientProvider>,
  );

const itemsOf = async (input: { row: ReportRow; role: ActingRole }) => {
  const user = userEvent.setup();
  draw(input);
  await user.click(
    screen.getByRole('button', {
      name: REPORTS.menu.replace('{entity}', input.row.entityName).replace('{year}', String(input.row.fiscalYear)),
    }),
  );
  return { user, items: screen.getAllByRole('menuitem') };
};

/**
 * S-06's row ⋯ (tasks 192, 216, 288): the report's latest file saved, and its deletion set apart — by the role held,
 * since the menu asks the membership itself — and no menu at all where it would hold neither.
 */
describe('ReportRowMenu', () => {
  it('offers the administrator the deletion of a report that is not filed, and nothing else', async () => {
    const { items } = await itemsOf({ row: ROW, role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR });
    expect(items.map((item) => item.textContent)).toEqual([REPORTS.deletion.item]);
  });

  it('saves a filed row’s latest file, for an editor, by the link the pass-through serves', async () => {
    const { user, items } = await itemsOf({ row: FILED, role: MEMBERSHIP_ROLE.EDITOR });
    expect(items.map((item) => item.textContent)).toEqual([REPORTS.filed.downloadLatest]);

    await user.click(items[0]);
    expect(saveExport).toHaveBeenCalledExactlyOnceWith('x2');
  });

  it('offers the administrator both on a filed row, the deletion saying why the report is kept', async () => {
    const { items } = await itemsOf({ row: FILED, role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR });
    expect(items.map((item) => item.textContent)).toEqual([
      REPORTS.filed.downloadLatest,
      REPORTS.deletion.unavailable.exported,
    ]);
  });

  it('offers a monitor’s officer the file and no deletion (task 248.2)', async () => {
    const { items } = await itemsOf({ row: FILED, role: ACTING_ROLE.MONITOR });
    expect(items.map((item) => item.textContent)).toEqual([REPORTS.filed.downloadLatest]);
  });

  it('is not drawn for a member who may not have the file (182/22)', () => {
    draw({ row: FILED, role: MEMBERSHIP_ROLE.VIEWER });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is not drawn for an editor on a row that is not filed', () => {
    draw({ row: ROW, role: MEMBERSHIP_ROLE.EDITOR });
    expect(screen.queryByRole('button')).toBeNull();
  });
});
