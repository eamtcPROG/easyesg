import { CreateOrganization } from './create-organization.use-case';
import { CountryNotSupportedError, OrganizationTypeNotRegisteredError } from '../errors/organization.errors';
import {
  FakeOrganizationFoundingStore,
  FakeOrganizationVocabulary,
} from '../testing/organization.fakes';

/** UC-49 (FR-13, D-1). No database, no container — the dependencies point inward. */
describe('CreateOrganization (UC-49)', () => {
  const build = (vocabulary = new FakeOrganizationVocabulary()) => {
    const store = new FakeOrganizationFoundingStore();
    return { store, useCase: new CreateOrganization(store, vocabulary) };
  };

  const command = {
    name: 'Fabrica de Cașcaval',
    countryCode: 'MD',
    contactEmail: null,
    contactPhone: null,
    type: null,
    founderAccountId: '00000000-0000-0000-0000-0000000000f1',
    sessionId: '00000000-0000-0000-0000-0000000000e1',
  };

  it('founds the organization and names the caller as its administrator', async () => {
    const { store, useCase } = build();

    const organization = await useCase.execute(command);

    expect(organization.name).toBe('Fabrica de Cașcaval');
    // The founder is carried to the store, not returned — FR-13's grant is the store's single
    // transaction, and this is the assertion that the identity reaches it at all.
    expect(store.founded).toEqual([
      {
        organization: {
          name: 'Fabrica de Cașcaval',
          // An omitted type is a direct SME (182/8), so no caller written before task 116.4 changes.
          type: 'direct_sme',
          countryCode: 'MD',
          contactEmail: null,
          contactPhone: null,
        },
        foundsFirstEntity: true,
        // A company may be what a monitor's request waits for, so the founding binds by its name (task 245).
        bindsWaitingRequests: { nameKey: 'fabrica de cascaval' },
        founderAccountId: '00000000-0000-0000-0000-0000000000f1',
        // The session is carried too, and it is what stops a founder who already had one
        // membership from ending the request with no active organization at all.
        sessionId: '00000000-0000-0000-0000-0000000000e1',
      },
    ]);
  });

  it('normalises the country to upper case before it is stored or looked up', async () => {
    const { store, useCase } = build();

    await useCase.execute({ ...command, countryCode: 'md' });

    // ISO renders alpha-2 upper case and the column stores it that way. Both halves matter: the
    // lookup has to find `md`'s vocabulary, and the row has to hold `MD` — one normalisation
    // serving two readers is why it happens here rather than in the DTO.
    expect(store.founded[0].organization.countryCode).toBe('MD');
  });

  it('does not normalise the name, because the DTO already has', async () => {
    const { store, useCase } = build();

    await useCase.execute({ ...command, name: 'Fabrica de Cașcaval' });

    // Trimming lives in `@Trim()` on the request DTO, and it has to: `@Length(1, 200)` measures
    // whatever reaches it, so a name of three spaces passed validation and a `.trim()` here then
    // stored the empty string the length check existed to refuse. Normalising in both places would
    // leave two answers to one question; `organizations.e2e-spec.ts` asserts the wire behaviour.
    expect(store.founded[0].organization.name).toBe('Fabrica de Cașcaval');
  });

  it('refuses a country that registers no legal-form vocabulary, writing nothing', async () => {
    const { store, useCase } = build();

    await expect(useCase.execute({ ...command, countryCode: 'FR' })).rejects.toBeInstanceOf(
      CountryNotSupportedError,
    );
    // The refusal is §7.2's stated boundary, and it lands *before* the write: permitting the
    // organization and refusing its legal form later would leave a real tenant permanently unable
    // to complete B1, discovered at filing time.
    expect(store.founded).toEqual([]);
  });

  it('treats a registered-but-empty vocabulary as a supported country', async () => {
    const { store, useCase } = build(new FakeOrganizationVocabulary({ md: [] }));

    await useCase.execute(command);

    // The port keeps "no vocabulary registered" and "registered with no entries" apart, and this is
    // the test that says why: the second is an editing mistake in configuration, and collapsing it
    // into the first would make a mistake indistinguishable from the deliberate country limit.
    expect(store.founded).toHaveLength(1);
  });

  describe('the organization’s type (task 116.4)', () => {
    const withAdvisor = () =>
      build(new FakeOrganizationVocabulary(undefined, ['direct_sme', 'advisor']));

    it('founds an advisor organization without its first reporting entity, its creator still the administrator', async () => {
      const { store, useCase } = withAdvisor();

      const organization = await useCase.execute({ ...command, type: 'advisor' });

      expect(organization.type).toBe('advisor');
      expect(store.founded[0]).toMatchObject({
        organization: { type: 'advisor' },
        foundsFirstEntity: false,
        // A firm is nobody's client, so nothing a monitor waits for can bind to it (task 245).
        bindsWaitingRequests: null,
        founderAccountId: command.founderAccountId,
      });
    });

    it('founds a monitoring organization with no entity and binding nothing (task 245)', async () => {
      const { store, useCase } = build(new FakeOrganizationVocabulary(undefined, ['direct_sme', 'monitor']));

      const organization = await useCase.execute({ ...command, type: 'monitor' });

      expect(organization.type).toBe('monitor');
      expect(store.founded[0]).toMatchObject({ foundsFirstEntity: false, bindsWaitingRequests: null });
    });

    it('refuses a type the vocabulary does not register, writing nothing', async () => {
      const { store, useCase } = build();

      await expect(useCase.execute({ ...command, type: 'advisor' })).rejects.toBeInstanceOf(
        OrganizationTypeNotRegisteredError,
      );
      expect(store.founded).toEqual([]);
    });

    it('refuses even the omitted type where the vocabulary no longer registers it', async () => {
      const { store, useCase } = build(new FakeOrganizationVocabulary(undefined, []));

      await expect(useCase.execute(command)).rejects.toBeInstanceOf(OrganizationTypeNotRegisteredError);
      expect(store.founded).toEqual([]);
    });
  });
});
