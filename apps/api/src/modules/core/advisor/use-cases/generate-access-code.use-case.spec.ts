import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { accessCodeHash } from '../domain/access-code';
import { AccessCodeForFirmError, AdvisorCodesUnavailableError } from '../errors/advisor.errors';
import { CLIENT_ID, FakeAccessCodeStore } from '../testing/advisor.fakes';
import { GenerateAccessCode } from './generate-access-code.use-case';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const WEEK_MS = 168 * 3_600_000;

const build = (input: { readonly type?: string; readonly lifetimeMs?: number | null; readonly minted?: string[] } = {}) => {
  const codes = new FakeAccessCodeStore(CLIENT_ID, () => NOW);
  const minted = [...(input.minted ?? ['K7MD2QXP9F3A'])];
  const useCase = new GenerateAccessCode(
    new FakeOrganizationStore(anOrganization({ id: CLIENT_ID, name: 'Brutăria Lina', type: input.type ?? 'direct_sme' })),
    codes,
    { lifetimeMs: () => (input.lifetimeMs === undefined ? WEEK_MS : input.lifetimeMs) },
    () => NOW,
    () => minted.shift() ?? 'ZZZZZZZZZZZZ',
  );
  return { useCase, codes };
};

describe('GenerateAccessCode (task 119.5)', () => {
  it('answers the code grouped, ending after the configured lifetime, and stores only its hash with the name', async () => {
    const { useCase, codes } = build();
    await expect(useCase.execute()).resolves.toEqual({
      code: 'K7MD-2QXP-9F3A',
      expiresAt: new Date(NOW.getTime() + WEEK_MS),
    });
    expect([...codes.codes.entries()]).toEqual([
      [
        accessCodeHash('K7MD2QXP9F3A'),
        { organizationId: CLIENT_ID, organizationName: 'Brutăria Lina', expiresAt: new Date(NOW.getTime() + WEEK_MS) },
      ],
    ]);
  });

  it('replaces the organization’s unused code, so the earlier one names nothing', async () => {
    const { useCase, codes } = build({ minted: ['AAAA1111BBBB', 'CCCC2222DDDD'] });
    await useCase.execute();
    await useCase.execute();
    expect([...codes.codes.keys()]).toEqual([accessCodeHash('CCCC2222DDDD')]);
    await expect(codes.spend({ codeHash: accessCodeHash('AAAA1111BBBB') })).resolves.toBeNull();
  });

  it('refuses an advisor firm, which is nobody’s client', async () => {
    await expect(build({ type: 'advisor' }).useCase.execute()).rejects.toBeInstanceOf(AccessCodeForFirmError);
  });

  it('fails closed where the lifetime cannot be read, storing nothing', async () => {
    const { useCase, codes } = build({ lifetimeMs: null });
    await expect(useCase.execute()).rejects.toBeInstanceOf(AdvisorCodesUnavailableError);
    expect(codes.codes.size).toBe(0);
  });
});
