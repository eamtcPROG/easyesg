import { describe, expect, it } from 'vitest';
import { CREATION_QUESTION, unansweredQuestion } from './unanswered-question';

describe('unansweredQuestion', () => {
  it('names the entity first, and alone, where neither is chosen', () => {
    expect(unansweredQuestion({})).toBe(CREATION_QUESTION.ENTITY);
  });

  it('names the period once an entity is chosen', () => {
    expect(unansweredQuestion({ entityId: 'e1' })).toBe(CREATION_QUESTION.PERIOD);
  });

  it('names nothing once both are', () => {
    expect(unansweredQuestion({ entityId: 'e1', periodId: 'p1' })).toBeNull();
  });
});
