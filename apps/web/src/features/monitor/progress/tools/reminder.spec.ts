import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProgressEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  PROGRESS_PANEL,
  REMINDER_NOTE_MAX_LENGTH,
  progressPanelHref,
  readProgressPanel,
  remindableEntries,
  reminderRequest,
} from './reminder';

/** S-47's reminder (task 251.2): which rows it reaches, its place in the address and the request a ticked form becomes. */

const entry = (id: string, remindable: boolean): ProgressEntry => ({
  request: {
    id,
    relationshipId: `rel-${id}`,
    clientOrganizationId: `org-${id}`,
    clientName: `Client ${id}`,
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
    requestedAt: 0,
    namedAt: null,
  },
  state: remindable ? 'overdue' : 'in_progress',
  completionPercent: null,
  figuresFrom: null,
  filedOn: null,
  remindedAt: null,
  remindable,
});

describe('the reminder’s rows', () => {
  it('offers the rows the board marks remindable, in the board’s order', () => {
    const entries = [entry('a', true), entry('b', false), entry('c', true)];
    expect(remindableEntries(entries).map((row) => row.request.id)).toEqual(['a', 'c']);
  });
});

describe('the reminder’s request', () => {
  const entries = [entry('a', true), entry('c', true)];

  it('sends the ticked requests in the board’s order, a blank note as none', () => {
    expect(reminderRequest({ fields: { note: '   ', chosen: { c: true, a: true } }, entries })).toEqual({
      requestIds: ['a', 'c'],
      note: null,
    });
  });

  it('trims the note it sends', () => {
    expect(reminderRequest({ fields: { note: '  Vă rugăm.  ', chosen: { a: true, c: false } }, entries })).toEqual({
      requestIds: ['a'],
      note: 'Vă rugăm.',
    });
  });

  it('is nothing where no request is ticked, so the form says so rather than sending', () => {
    expect(reminderRequest({ fields: { note: 'x', chosen: { a: false } }, entries })).toBeNull();
  });
});

describe('the reminder’s place in the address', () => {
  it('reads the reminder from `?panel=remind` and nothing else', () => {
    expect(readProgressPanel(new URLSearchParams('panel=remind'))).toBe(PROGRESS_PANEL.REMIND);
    expect(readProgressPanel(new URLSearchParams('panel=ask'))).toBeNull();
    expect(readProgressPanel(new URLSearchParams(''))).toBeNull();
  });

  it('opens and closes it, keeping the view', () => {
    expect(progressPanelHref({ pathname: '/monitor/progress', search: '?state=overdue', panel: PROGRESS_PANEL.REMIND })).toBe(
      '/monitor/progress?state=overdue&panel=remind',
    );
    expect(progressPanelHref({ pathname: '/monitor/progress', search: '?panel=remind', panel: null })).toBe(
      '/monitor/progress',
    );
  });
});

/**
 * The note's bound is the api's, and this holds the two copies together: the contract publishes `maxLength`, so a
 * lowered bound on the api fails here rather than reaching a reader as a refusal of a note the form accepted.
 */
describe('the note’s bound', () => {
  it('is the one the committed contract publishes', () => {
    const contract = JSON.parse(
      readFileSync(join(__dirname, '../../../../../../../packages/contracts/openapi/v1.json'), 'utf8'),
    ) as { components: { schemas: { RemindLateClientsRequestDto: { properties: { note: { maxLength: number } } } } } };

    expect(contract.components.schemas.RemindLateClientsRequestDto.properties.note.maxLength).toBe(REMINDER_NOTE_MAX_LENGTH);
  });
});
