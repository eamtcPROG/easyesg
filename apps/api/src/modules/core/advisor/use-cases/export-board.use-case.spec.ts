import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import type { BoardClient } from '../models/board.model';
import { FIRM_ID, FakeAdvisorRelationshipStore, FakeClientWorld, aRelationship } from '../testing/advisor.fakes';
import { ExportBoard } from './export-board.use-case';
import { ReadBoard } from './read-board.use-case';

const CLIENT = '00000000-0000-0000-0000-00000000c001';

const build = (failing: string[] = []) => {
  const world = new FakeClientWorld({}, { [CLIENT]: [] }, new Set(failing));
  const written: { clients: readonly BoardClient[]; locale: string }[] = [];
  const board = new ReadBoard(
    new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: 'advisor' })),
    new FakeAdvisorRelationshipStore([
      aRelationship({ clientOrganizationId: CLIENT, state: RELATIONSHIP_STATE.ACTIVE, entityScope: ['e1'] }),
    ]),
    world.work,
    world.reads,
    () => new Date('2026-12-03T10:00:00.000Z'),
  );
  const useCase = new ExportBoard(board, {
    write: (input) => {
      written.push(input);
      return new Uint8Array([1]);
    },
  });
  return { useCase, written };
};

describe('ExportBoard (task 118.4)', () => {
  it('writes the board as read, in the reader’s language', async () => {
    const { useCase, written } = build();
    await expect(useCase.execute({ locale: 'en' })).resolves.toEqual(new Uint8Array([1]));
    expect(written).toEqual([{ clients: [expect.objectContaining({ clientOrganizationId: CLIENT, outcome: 'read' })], locale: 'en' }]);
  });

  it('writes nothing where a client cannot be read', async () => {
    const { useCase, written } = build([CLIENT]);
    await expect(useCase.execute({ locale: 'ro' })).rejects.toThrow();
    expect(written).toEqual([]);
  });
});
