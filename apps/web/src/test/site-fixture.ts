import {
  DISCLOSURE_KIND,
  DISCLOSURE_ORIGIN,
  DISCLOSURE_STATE,
  type AddressMatch,
  type DisclosureField,
} from '@easyesg/contracts';
import { SITE_ELEMENT } from '@/features/wizard/tools/site-fields';
import { TYPED_AXIS } from '@/features/wizard/tools/typed-axis';

/**
 * One of B1's sites as the step serves it, and an address as the search answers it (task 292) — for the specs that read
 * a site, which are the wizard's rules, its components and the browser's half of the search. Names and coordinates are
 * public places in Bălți.
 */
export const siteField = (over: Partial<DisclosureField> & { readonly elementKey: string }): DisclosureField => ({
  changeCount: 0,
  places: null,
  dimensionKey: '',
  dimensionLabel: null,
  origin: DISCLOSURE_ORIGIN.REPORTED,
  derived: false,
  summed: false,
  derivedFrom: [],
  explanation: null,
  overriddenBy: null,
  ordinal: 0,
  currency: null,
  kind: DISCLOSURE_KIND.TEXT,
  periodType: 'instant',
  axes: [TYPED_AXIS.SITE],
  repeating: true,
  order: 0,
  label: over.elementKey,
  labelStanding: null,
  help: null,
  helpStanding: null,
  options: null,
  held: null,
  defaultValue: null,
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  unitCode: null,
  unitCodes: [],
  state: DISCLOSURE_STATE.MISSING,
  notAvailableReason: null,
  carriedForward: false,
  fromRecord: false,
  followsScope: false,
  answeredIn: null,
  applicable: true,
  applicabilityCause: null,
  drivesApplicability: false,
  ...over,
});

const COUNTRIES = [
  { value: 'country:MD', code: 'MD', label: 'Republica Moldova', labelStanding: null, labelLanguage: null },
  { value: 'country:RO', code: 'RO', label: 'România', labelStanding: null, labelLanguage: null },
] as unknown as NonNullable<DisclosureField['options']>;

/** The five fields of one site, each answered where `answers` names it. */
export const siteRow = (
  answers: Partial<Record<keyof typeof SITE_ELEMENT, string>> = {},
  over: Partial<DisclosureField> = {},
): readonly DisclosureField[] =>
  (Object.keys(SITE_ELEMENT) as (keyof typeof SITE_ELEMENT)[]).map((name) => {
    const answer = answers[name];
    return siteField({
      elementKey: SITE_ELEMENT[name],
      ...(SITE_ELEMENT[name] === SITE_ELEMENT.COUNTRY ? { kind: DISCLOSURE_KIND.ENUMERATION, options: COUNTRIES } : {}),
      ...(answer === undefined ? {} : { valueText: answer, state: DISCLOSURE_STATE.OK }),
      ...over,
    });
  });

/** A building in Bălți, as the search answers one. */
export const BALTI_BUILDING: AddressMatch = {
  kind: 'house',
  street: 'Strada Independenței',
  houseNumber: '12',
  settlement: 'Bălți',
  district: 'Municipiul Bălți',
  postalCode: 'MD-3100',
  countryCode: 'MD',
  latitude: '47.761200',
  longitude: '27.928900',
};

/** A village chosen by itself: no street, no number, and a district that tells it from its namesakes. */
export const VILLAGE: AddressMatch = {
  kind: 'settlement',
  street: null,
  houseNumber: null,
  settlement: 'Costești',
  district: 'Raionul Ialoveni',
  postalCode: null,
  countryCode: 'MD',
  latitude: '46.868100',
  longitude: '28.768300',
};
