import { ENTITY_STATUS, type ReportingEntity } from '@easyesg/contracts';

/** A company's record as the api serves it, with nothing given but its name (task 316) — for the specs of S-13's parts. */
export const reportingEntity = (over: Partial<ReportingEntity> = {}): ReportingEntity => ({
  id: 'e1',
  name: 'Brutăria Lina SRL',
  legalForm: null,
  idno: null,
  lei: null,
  registeredAddressLine1: null,
  registeredAddressLine2: null,
  registeredLocality: null,
  registeredPostalCode: null,
  reportContactName: null,
  reportContactEmail: null,
  naceCodes: [],
  activitiesToReview: 0,
  status: ENTITY_STATUS.ACTIVE,
  archivedAt: null,
  consolidationBasis: null,
  consolidationMembers: [],
  sites: [],
  createdAt: 1_788_000_000_000,
  updatedAt: 1_788_000_000_000,
  ...over,
});

type StoredSite = ReportingEntity['sites'][number];

/** One of its sites, with nothing given but its name. */
export const storedSite = (over: Partial<StoredSite> & Pick<StoredSite, 'id' | 'name'>): StoredSite => ({
  addressLine1: null,
  locality: null,
  postalCode: null,
  countryCode: null,
  latitude: null,
  longitude: null,
  ...over,
});
