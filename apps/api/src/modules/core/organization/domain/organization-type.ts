import { ORGANIZATION_TYPE } from '../models/organization.model';

/**
 * What an organization's type decides, as two questions asked of it (task 116; FR-13, FR-190; §12.5.6's task-182
 * identity and organization row, 182/8). Pure, so the two rules are each a unit spec rather than a database fixture.
 *
 * **The two are drawn differently, and each line is its row's.** 116.4 founds the first reporting entity of task-175
 * row (3) for a direct SME **only** — *a type that is not a direct SME* founds none — while 116.1 refuses entities and
 * periods to the **advisor** type, the one type FR-190 says holds no reports. A type registered later founds no entity
 * and may still hold reports until its own requirement says otherwise (the monitoring type's is `functional_requirements.md`
 * OQ-16, open).
 */

/** Whether creating an organization of this type founds its first reporting entity in the same transaction. */
export const foundsFirstEntity = (type: string): boolean => type === ORGANIZATION_TYPE.DIRECT_SME;

/** Whether an organization of this type may hold reporting entities and reporting periods (FR-190 behaviour 4). */
export const holdsReports = (type: string): boolean => type !== ORGANIZATION_TYPE.ADVISOR;
