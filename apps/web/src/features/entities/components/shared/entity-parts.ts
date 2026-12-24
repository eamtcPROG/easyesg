/**
 * The record's parts, by the id each one's section carries — which the create form's side column links to and a
 * finding's link may name. Declared once, in `components/shared/`, since the sections and the links must agree on every
 * one.
 */
export const ENTITY_PART = {
  IDENTITY: 'identity',
  ADDRESS: 'registered-address',
  BOUNDARY: 'boundary',
  SITES: 'sites',
  REPORT_CONTACT: 'report-contact',
} as const;

export type EntityPart = (typeof ENTITY_PART)[keyof typeof ENTITY_PART];

/** Each part's heading, as a key of the record's namespace: the heading and the link to it are the same words. */
export const ENTITY_PART_HEADING = {
  [ENTITY_PART.IDENTITY]: 'identity.heading',
  [ENTITY_PART.ADDRESS]: 'address.heading',
  [ENTITY_PART.BOUNDARY]: 'boundary.heading',
  [ENTITY_PART.SITES]: 'sites.heading',
  [ENTITY_PART.REPORT_CONTACT]: 'reportContact.heading',
} as const satisfies Record<EntityPart, string>;
