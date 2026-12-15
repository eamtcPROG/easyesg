import { CHANGED_RECORD, CHANGE_ACTION, type ChangeAction, type ChangedRecord } from '../models/member-export.model';

/**
 * Every table whose changes are captured, and the thing a person reading their export would call it (task 198;
 * `architecture.md` §12.5.6's task-198 row (1)). `member-export.e2e-spec.ts` holds these keys equal to the tables the
 * database captures, so a table audited later is worded before it ships.
 *
 * Two share a member: an advisor's staff scope and a monitor's officer limit are both the clients a colleague may open.
 */
export const CHANGED_RECORDS: Readonly<Record<string, ChangedRecord>> = {
  'core.organization': CHANGED_RECORD.ORGANIZATION,
  'identity.membership': CHANGED_RECORD.MEMBERSHIP,
  'identity.invitation': CHANGED_RECORD.INVITATION,
  'core.org_relationship': CHANGED_RECORD.RELATIONSHIP,
  'core.reporting_entity': CHANGED_RECORD.ENTITY,
  'core.site': CHANGED_RECORD.SITE,
  'core.consolidation_member': CHANGED_RECORD.SUBSIDIARY,
  'core.reporting_period': CHANGED_RECORD.PERIOD,
  'core.report': CHANGED_RECORD.REPORT,
  'core.report_disclosure_value': CHANGED_RECORD.REPORT_ANSWER,
  'core.report_derivation_input': CHANGED_RECORD.DERIVATION_INPUT,
  'core.calc_source': CHANGED_RECORD.CALCULATOR_LINE,
  'core.advisor_staff_scope': CHANGED_RECORD.COLLEAGUE_CLIENTS,
  'core.monitor_officer_limit': CHANGED_RECORD.COLLEAGUE_CLIENTS,
  'core.advisor_access_code': CHANGED_RECORD.ACCESS_CODE,
  'core.monitor_report_request': CHANGED_RECORD.REPORT_REQUEST,
};

export const changedRecordOf = (table: string): ChangedRecord => CHANGED_RECORDS[table] ?? CHANGED_RECORD.OTHER;

/** The statements the capture trigger records, by PostgreSQL's own names for them. */
const ACTIONS: Readonly<Record<string, ChangeAction>> = {
  INSERT: CHANGE_ACTION.ADDED,
  UPDATE: CHANGE_ACTION.CHANGED,
  DELETE: CHANGE_ACTION.REMOVED,
};

export const changeActionOf = (operation: string): ChangeAction => ACTIONS[operation] ?? CHANGE_ACTION.CHANGED;
