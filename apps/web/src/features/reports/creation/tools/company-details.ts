import type { CreateReportRequest, NaceCodeMatch, ReportingEntity } from '@easyesg/contracts';
import { idnoFault, type IdentifierFault } from '@/features/entities/tools/identifiers';
import type { LegalFormOption } from '@/features/entities/tools/legal-forms';

/**
 * The three things a report takes from the company's record that a first report usually finds missing (task 314;
 * `architecture.md` §12.5.6's task-314 row (1)): the company is founded with a name alone.
 */
export const COMPANY_DETAIL = { IDNO: 'idno', LEGAL_FORM: 'legal_form', ACTIVITIES: 'activities' } as const;

export type CompanyDetail = (typeof COMPANY_DETAIL)[keyof typeof COMPANY_DETAIL];

/** What S-39 holds of them as they are given; an empty one was not. */
export interface CompanyDetails {
  readonly idno: string;
  readonly legalForm: string;
  /** Whole matches rather than codes, since the picker shows each by name. */
  readonly activities: readonly NaceCodeMatch[];
}

export const NO_DETAILS: CompanyDetails = { idno: '', legalForm: '', activities: [] };

/** What the company's record holds none of, in the order the screen asks. */
export const missingDetails = (
  entity: Pick<ReportingEntity, 'idno' | 'legalForm' | 'naceCodes'>,
): readonly CompanyDetail[] => [
  ...(entity.idno === null ? [COMPANY_DETAIL.IDNO] : []),
  ...(entity.legalForm === null ? [COMPANY_DETAIL.LEGAL_FORM] : []),
  ...(entity.naceCodes.length === 0 ? [COMPANY_DETAIL.ACTIVITIES] : []),
];

/** What a reader may choose from while the details are asked. */
export interface CompanyDetailOffers {
  /** The organization's country's legal forms — none where they could not be read. */
  readonly legalForms: readonly LegalFormOption[];
  /** What the activity picker lists before anything is typed. */
  readonly suggestions: readonly NaceCodeMatch[];
}

/**
 * What the screen asks of the company chosen: what its record lacks, for a reader who may write there — nothing where
 * `offers` is `null`, which is every other reader. **A legal form with no list to choose it from is not asked**: the
 * question would have no answer, and it is optional.
 */
export const askedDetails = (input: {
  readonly missing: readonly CompanyDetail[];
  readonly offers: CompanyDetailOffers | null;
}): readonly CompanyDetail[] => {
  const { missing, offers } = input;
  if (offers === null) return [];
  return missing.filter((detail) => detail !== COMPANY_DETAIL.LEGAL_FORM || offers.legalForms.length > 0);
};

/** The details as they stand and which of them are on the screen: one that is not asked is neither judged nor sent. */
interface AskedOf {
  readonly details: CompanyDetails;
  readonly asked: readonly CompanyDetail[];
}

/** What is wrong with the IDNO given, by S-13's own reading — `null` where it holds, is blank, or is not asked. */
export const idnoProblem = ({ details, asked }: AskedOf): IdentifierFault | null =>
  asked.includes(COMPANY_DETAIL.IDNO) ? idnoFault(details.idno) : null;

/** The details as the request carries them — **`undefined` where none was given**, so an untouched section sends nothing. */
export const givenDetails = ({ details, asked }: AskedOf): CreateReportRequest['entityDetails'] => {
  const idno = asked.includes(COMPANY_DETAIL.IDNO) ? details.idno.trim() : '';
  const legalForm = asked.includes(COMPANY_DETAIL.LEGAL_FORM) ? details.legalForm : '';
  const activities = asked.includes(COMPANY_DETAIL.ACTIVITIES) ? details.activities : [];
  const given = {
    ...(idno === '' ? {} : { idno }),
    ...(legalForm === '' ? {} : { legalForm }),
    ...(activities.length === 0 ? {} : { naceCodes: activities.map(({ key }) => key) }),
  };
  return Object.keys(given).length === 0 ? undefined : given;
};
