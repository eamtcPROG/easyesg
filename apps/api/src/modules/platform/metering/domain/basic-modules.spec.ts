import { basicModules } from './basic-modules';

describe('basicModules (task 69.3)', () => {
  it('keeps the Basic modules in the version’s order and leaves the Comprehensive ones out', () => {
    expect(basicModules(['B1', 'B2', 'B10', 'B11', 'C1', 'C9'])).toEqual(['B1', 'B2', 'B10', 'B11']);
  });
});
