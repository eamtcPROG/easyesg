import { anEntity } from '../testing/entity.fakes';
import { missingDetails } from './missing-details';

/** FR-17 behaviour 11: what a report may bring fills the entity's record and never replaces what it holds. */
describe('missingDetails', () => {
  const GIVEN = { idno: '1003600158022', legalForm: 'sa', naceCodes: ['2:10.71'] };

  it('keeps every detail given where the record holds none of them', () => {
    const entity = anEntity({ idno: null, legalForm: null, naceCodes: [] });

    expect(missingDetails({ entity, details: GIVEN })).toEqual(GIVEN);
  });

  it.each([
    ['the IDNO', { idno: '1003600012346' }, { legalForm: 'sa', naceCodes: ['2:10.71'] }],
    ['the legal form', { legalForm: 'srl' }, { idno: '1003600158022', naceCodes: ['2:10.71'] }],
    ['the activities', { naceCodes: ['2:11.02'] }, { idno: '1003600158022', legalForm: 'sa' }],
  ])('leaves out %s the record already holds', (_, held, left) => {
    const entity = anEntity({ idno: null, legalForm: null, naceCodes: [], ...held });

    expect(missingDetails({ entity, details: GIVEN })).toEqual(left);
  });

  it('reads a detail given as nothing as one not given', () => {
    const entity = anEntity({ idno: null, legalForm: null, naceCodes: [] });

    expect(missingDetails({ entity, details: { idno: null, legalForm: null, naceCodes: [] } })).toEqual({});
  });
});
