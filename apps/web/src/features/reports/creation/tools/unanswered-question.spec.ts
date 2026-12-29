import { describe, expect, it } from 'vitest';
import { CREATION_QUESTION, unansweredQuestion } from './unanswered-question';

describe('unansweredQuestion', () => {
  it('names the company first, and alone, where neither is chosen or the year came first', () => {
    expect(unansweredQuestion({})).toBe(CREATION_QUESTION.ENTITY);
    expect(unansweredQuestion({ year: 2026 })).toBe(CREATION_QUESTION.ENTITY);
  });

  it('names the year once a company is chosen', () => {
    expect(unansweredQuestion({ entityId: 'e1' })).toBe(CREATION_QUESTION.YEAR);
  });

  it('names nothing once both are', () => {
    expect(unansweredQuestion({ entityId: 'e1', year: 2026 })).toBeNull();
  });
});
