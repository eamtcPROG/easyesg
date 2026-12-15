import { describe, expect, it } from 'vitest';
import { articleTrailHref } from './article-trail-href';

describe('articleTrailHref (S-33; task 227)', () => {
  it('answers the bare path where the link carries nothing', () => {
    expect(articleTrailHref('/help', {})).toBe('/help');
  });

  it('carries the help’s language and the topic, in the order given', () => {
    expect(articleTrailHref('/help', { lang: 'ru', topic: 'reporting' })).toBe('/help?lang=ru&topic=reporting');
  });

  it('encodes a value as a query string does', () => {
    expect(articleTrailHref('/help', { topic: 'gaze & energie' })).toBe('/help?topic=gaze+%26+energie');
  });
});
