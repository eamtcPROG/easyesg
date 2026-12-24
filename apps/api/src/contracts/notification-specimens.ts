import { RELATIONSHIP_LAST_DAY, RELATIONSHIP_NOTICE, RELATIONSHIP_NOTICE_SIDE } from './advisor-relationship-notice';
import { MONITORING_NOTE, MONITORING_NOTICE, MONITORING_NOTICE_SIDE, MONITORING_SCOPE_WORD } from './monitoring-notice';
import type { NoticeParam } from './notice-params';
import { REPORT_DEADLINE_SOURCE } from './report-notices';
import { NOTIFICATION_CATEGORY, type NotificationCategoryKey } from './notification.port';

/** The organization and entity every specimen names, so the console's examples read as one business. */
const SPECIMEN_ENTITY = 'Brutăria Lina SRL';
const SPECIMEN_TAXONOMY = '2026-05-01';

/**
 * One request's facts, every one present (task 236) — what support's mail and the sender's copy both print, read by both
 * specimens, so the two render the same request.
 */
const SPECIMEN_SUPPORT_REQUEST = {
  reference: 'SR-000042',
  senderName: 'Ana Ceban',
  senderEmail: 'ana@exemplu.md',
  senderOrigin: 'organization',
  organizationName: SPECIMEN_ENTITY,
  topic: 'reporting',
  replyLocale: 'ro',
  question: 'Chiria include energia electrică, iar factura este pe numele proprietarului. Ce cifră introduc în B3?',
  module: 'B3',
  reportNamed: 'yes',
  reportEntity: SPECIMEN_ENTITY,
  reportYear: '2026',
  taxonomyVersion: SPECIMEN_TAXONOMY,
  factorSet: 'MD 2026 · revision 2',
  role: 'editor',
  interfaceLocale: 'ro',
  browser: 'Chrome 141 · Windows',
  // Task 238: the sender let support read the report for 24 hours.
  supportAccess: 'granted',
};

/**
 * One set of example values per notification category — what A-17 renders each category's wording with, so an operator
 * reads a message rather than a template (task 67.10; §12.5.6's task-67.10 row (1)).
 *
 * **A `Record` over the category vocabulary**, so a category added without its specimen does not compile — the
 * category's producer brings its example with it, as it brings its wording. **Beside the vocabulary**, in the one
 * surface the producers share, for the reason `NOTIFICATION_CATEGORY` is here. Each specimen names every placeholder
 * its category's wording uses, and `notification-wording.spec.ts` holds it to that in every locale. The values are
 * examples, not data: a name, an entity, a link that goes nowhere — and, since task 51.2, a field list and a date, which
 * the console renders in each locale as a recipient would read them (`NoticeParam`).
 */
export const NOTIFICATION_SPECIMEN: Readonly<Record<NotificationCategoryKey, Readonly<Record<string, NoticeParam>>>> = {
  [NOTIFICATION_CATEGORY.EMAIL_VERIFICATION]: { link: specimenLink('verify?token=…') },
  [NOTIFICATION_CATEGORY.PASSWORD_RESET]: { link: specimenLink('reset?token=…') },
  [NOTIFICATION_CATEGORY.INVITATION]: { link: specimenLink('invitation/…'), organizationName: SPECIMEN_ENTITY },
  [NOTIFICATION_CATEGORY.ADMIN_INVITATION]: { link: 'https://console.easyesg.md/invitation/…' },
  [NOTIFICATION_CATEGORY.MANUAL_REMINDER]: {
    link: specimenLink('reports/…'),
    senderName: 'Ana Rusu',
    entityName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
    noteGiven: 'given',
    note: 'Mai lipsesc datele despre consumul de energie.',
  },
  // One report reached, the wording's fuller arm: it names the entity and the year as well as the two sets.
  [NOTIFICATION_CATEGORY.REPORT_UPDATE]: {
    link: specimenLink('reports/…/calculator'),
    cause: 'factors',
    version: '',
    reach: 'one',
    setLabel: '2026.1',
    newSetLabel: '2026.2',
    entityName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
  },
  // Three fields in two modules: enough to show the list's shape, the module and its fields' labels.
  [NOTIFICATION_CATEGORY.OUTSTANDING_REPORT]: {
    link: specimenLink('reports/…'),
    entityName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
    count: 3,
    intervalDays: 7,
    fields: {
      fieldList: {
        taxonomyVersion: SPECIMEN_TAXONOMY,
        modules: [
          { module: 'B1', elementKeys: ['Turnover', 'NumberOfEmployees'] },
          { module: 'B3', elementKeys: ['TotalEnergyConsumption'] },
        ],
      },
    },
  },
  // A week before the due date, the report begun: the wording's fuller arm, which counts what is left.
  [NOTIFICATION_CATEGORY.REPORT_DEADLINE]: {
    link: specimenLink('reports/…'),
    entityName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
    dueDate: { calendarDate: '2027-05-30' },
    daysRemaining: 7,
    started: 'yes',
    outstanding: 4,
    source: REPORT_DEADLINE_SOURCE.OWN,
    monitorName: '',
  },
  // A finished PDF — the wording's commoner arm; the failed arm reads the same four values.
  [NOTIFICATION_CATEGORY.EXPORT_FINISHED]: {
    link: specimenLink('reports/…/export'),
    entityName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
    format: 'pdf',
    outcome: 'completed',
  },
  // A member writing for their organization — the wording's fullest arm; a visitor's leaves the organization out.
  [NOTIFICATION_CATEGORY.SUPPORT_REQUEST]: {
    link: 'https://console.easyesg.md/',
    ...SPECIMEN_SUPPORT_REQUEST,
  },
  // The sender's copy of the same request, every fact present (task 236); it opens the help centre.
  [NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY]: {
    link: specimenLink('help'),
    ...SPECIMEN_SUPPORT_REQUEST,
  },
  // The firm told two weeks ahead that its grant runs out (task 121.1) — the arm that reads every value: both names,
  // the last day and the days left. The other seven notices read a subset of the same.
  [NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]: {
    link: specimenLink('clients'),
    notice: RELATIONSHIP_NOTICE.EXPIRING,
    side: RELATIONSHIP_NOTICE_SIDE.FIRM,
    firmName: 'Contabil Expert SRL',
    clientName: SPECIMEN_ENTITY,
    hasLastDay: RELATIONSHIP_LAST_DAY.YES,
    lastDay: { calendarDate: '2027-05-31' },
    daysRemaining: 14,
  },
  // A monitor's invitation to register (task 245.1): both names, the address's company as the monitor typed it.
  [NOTIFICATION_CATEGORY.MONITORING_CLIENT_INVITATION]: {
    link: specimenLink('register'),
    monitorName: 'Banca Verde SA',
    clientName: SPECIMEN_ENTITY,
  },
  // FR-228's notices (task 251.1): a report the monitor asked for, told to the client, with its year and due date.
  [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: {
    link: specimenLink('organization/users/monitoring'),
    notice: MONITORING_NOTICE.REPORT_REQUESTED,
    side: MONITORING_NOTICE_SIDE.CLIENT,
    monitorName: 'Banca Verde SA',
    clientName: SPECIMEN_ENTITY,
    fiscalYear: '2026',
    scope: MONITORING_SCOPE_WORD.BASIC,
    dueDate: { calendarDate: '2027-05-31' },
    hasNote: MONITORING_NOTE.NO,
    note: '',
    daysRemaining: 0,
  },
};

function specimenLink(path: string): string {
  return `https://app.easyesg.md/${path}`;
}
