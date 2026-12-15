import { describe, expect, it } from 'vitest';
import { helpOriginFrom, helpOriginOf, helpOriginQuery, originStepOf } from './help-origin';

const REPORT = '0b6c5f0e-8a3e-4f43-9a51-2a1d7c3e9f10';

describe('helpOriginOf', () => {
  it('reads a path of this app as given', () => {
    expect(helpOriginOf(`/reports/${REPORT}/B8`)).toBe(`/reports/${REPORT}/B8`);
    expect(helpOriginOf('/organization')).toBe('/organization');
  });

  it('reads nothing that could lead elsewhere, nothing past 512 characters, and nothing repeated', () => {
    expect(helpOriginOf('//evil.example/x')).toBeNull();
    expect(helpOriginOf('https://evil.example')).toBeNull();
    expect(helpOriginOf('/\\evil.example')).toBeNull();
    expect(helpOriginOf('reports')).toBeNull();
    expect(helpOriginOf('')).toBeNull();
    expect(helpOriginOf(undefined)).toBeNull();
    expect(helpOriginOf(['/a', '/b'])).toBeNull();
    expect(helpOriginOf(`/${'a'.repeat(511)}`)).toHaveLength(512);
    expect(helpOriginOf(`/${'a'.repeat(512)}`)).toBeNull();
  });
});

describe('helpOriginQuery', () => {
  it('carries the origin as `from`, and nothing where there is none', () => {
    expect(helpOriginQuery('/organization')).toEqual({ from: '/organization' });
    expect(helpOriginQuery(null)).toEqual({});
  });
});

describe('helpOriginFrom', () => {
  it('is the screen’s path, and none inside the help centre', () => {
    expect(helpOriginFrom(`/reports/${REPORT}/B8`)).toBe(`/reports/${REPORT}/B8`);
    expect(helpOriginFrom('/help')).toBeNull();
    expect(helpOriginFrom('/help/locking')).toBeNull();
    expect(helpOriginFrom('/helpful')).toBe('/helpful');
  });
});

describe('originStepOf', () => {
  it('names a wizard step’s report and module', () => {
    expect(originStepOf(`/reports/${REPORT}/B8`)).toEqual({ reportId: REPORT, module: 'B8' });
  });

  it('reads the calculator as B3, and a segment the release does not word as no module', () => {
    expect(originStepOf(`/reports/${REPORT}/calculator`)).toEqual({
      reportId: REPORT,
      module: 'B3',
    });
    expect(originStepOf(`/reports/${REPORT}/preview`)).toEqual({
      reportId: REPORT,
      module: null,
    });
  });

  it('names neither for any other path, or none', () => {
    expect(originStepOf(`/reports/${REPORT}`)).toBeNull();
    expect(originStepOf('/reports/not-an-id/B8')).toBeNull();
    expect(originStepOf(`/reports/${REPORT}/B8/extra`)).toBeNull();
    expect(originStepOf(null)).toBeNull();
  });
});
