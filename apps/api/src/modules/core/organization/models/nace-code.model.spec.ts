import { RECORDED_WITHOUT_REVISION, naceCodeKey, naceCodeOf } from './nace-code.model';

/** Task 297: one spelling of a code with its revision, read back as it was written. */
describe('an activity code with its revision', () => {
  it('reads back what it writes, a section’s letter included', () => {
    for (const ref of [{ revision: '2', code: '10.71' }, { revision: '2.1', code: 'V' }]) {
      expect(naceCodeOf({ text: naceCodeKey(ref), unqualified: 'never read' })).toEqual(ref);
    }
  });

  it('gives a bare code the revision its caller says, which differs between a record and a request', () => {
    expect(naceCodeOf({ text: '10.71', unqualified: RECORDED_WITHOUT_REVISION })).toEqual({ revision: '2', code: '10.71' });
    expect(naceCodeOf({ text: '10.71', unqualified: '2.1' })).toEqual({ revision: '2.1', code: '10.71' });
  });
});
