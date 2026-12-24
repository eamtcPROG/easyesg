import type { DataSource } from 'typeorm';
import { ConfigurationReadingStaleError } from '../src/infrastructure/configuration/configuration-reading-stale.error';
import { ConfigurationPayloadRefusedError } from '../src/infrastructure/configuration/configuration-payload-refused.error';
import { ConfigurationPublisher } from '../src/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationRevisions } from '../src/infrastructure/configuration/configuration-revisions.service';
import { ConfigurationWindowOverlapError } from '../src/infrastructure/configuration/configuration-window-overlap.error';
import { lockSlot } from '../src/infrastructure/configuration/configuration-sql';
import { connectAs } from './support/database';

/**
 * A slot worked on a revision at a time (task 295; FR-71 … FR-73; §12.5.6's task-295 row (2), (4), (5)), against the
 * real tables, their exclusion key and their trigger.
 *
 * What only this suite can prove: that a revision starting inside an open window ends it **as the database holds it**,
 * the version keeping the number and the window it was published with; that a change made against a stale reading leaves
 * both tables as they were; that the replacement is announced from its day; and that a revert finds a window by the day
 * it starts after a later revision ended it.
 *
 * **Two kinds**: one no rule governs, and `emission_factor_set` for what a replacement announces and refuses, under a
 * country of this run's own — so no other suite's set moves, and nothing here is in force for a report.
 */
const RUN = `${process.pid}-${Date.now()}`;
const KIND = `revisions_test_${process.pid}`;
const FACTORS = 'emission_factor_set';
const COUNTRY = `r-${RUN}`;
const OPERATOR = '01920000-0000-7000-8000-0000000000ab';
const APPLICATION = 'easyesg-revisions-app';
const NEVER_READ = { revisions: [], draftedAt: null };

const factorSet = (label: string) => ({
  label,
  sources: [{ key: 'natural_gas', ghgScope: 'scope_1', emissionFactor: '0.2', units: { MWh: '1' }, reference: 'A source.' }],
});

describe('a configuration slot worked on a revision at a time (task 295)', () => {
  let app: DataSource;
  let owner: DataSource;
  let revisions: ConfigurationRevisions;

  const slot = (over: Partial<Parameters<ConfigurationRevisions['publish']>[0]> = {}) => ({
    kind: KIND,
    scope: 'md',
    payload: { v: 1 },
    validFrom: null,
    validTo: null,
    actorId: OPERATOR,
    read: NEVER_READ,
    ...over,
  });

  /** What is in force, window by window, as the schedule holds it. */
  const inForce = (kind = KIND, scope = 'md') =>
    owner.query<{ revision: number; validity: string; recorded: string; state: string }[]>(
      `SELECT v.revision, s.validity::text AS validity, v.validity::text AS recorded, v.state::text AS state
         FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2 ORDER BY lower(s.validity) NULLS FIRST`,
      [kind, scope],
    );
  const versions = () =>
    owner.query<{ revision: number; state: string; payload: unknown; created_by: string | null }[]>(
      `SELECT revision, state::text AS state, payload, created_by FROM config.entry_version WHERE kind = $1 ORDER BY revision`,
      [KIND],
    );
  const replacements = () =>
    owner.query<{ payload: Record<string, unknown> }[]>(
      `SELECT payload FROM audit.outbox_event
        WHERE event_type = 'calculator.factor_set_replaced' AND payload->>'scope' = $1 ORDER BY occurred_at`,
      [COUNTRY],
    );

  /** The replacements announced for this run's country, as the notice reads them. */
  const announced = async () =>
    (await replacements()).map(({ payload }) => ({
      leaving: payload.leavingRevision,
      entering: payload.enteringRevision,
      from: payload.from,
    }));

  /** Waits until `count` of this suite's connections stand waiting on an advisory lock, so a lock is seen held. */
  const waitersOnAdvisoryLocks = async (count: number): Promise<void> => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const [row] = await app.query<{ waiting: number }[]>(
        `SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE application_name = $1 AND wait_event_type = 'Lock' AND wait_event = 'advisory'`,
        [APPLICATION],
      );
      if (row.waiting >= count) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`fewer than ${count} act(s) ever waited on the slot's lock`);
  };

  const clear = async () => {
    await owner.query(`ALTER TABLE config.entry_version DISABLE TRIGGER reject_published_edit`);
    for (const [kind, scope] of [[KIND, '%'], [FACTORS, COUNTRY]]) {
      await owner.query(`DELETE FROM config.entry_schedule WHERE kind = $1 AND scope LIKE $2`, [kind, scope]);
      await owner.query(`DELETE FROM config.entry_version WHERE kind = $1 AND scope LIKE $2`, [kind, scope]);
    }
    await owner.query(`ALTER TABLE config.entry_version ENABLE TRIGGER reject_published_edit`);
    await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id IS NULL AND payload->>'scope' = $1`, [COUNTRY]);
  };

  beforeAll(async () => {
    app = await connectAs('DB_USER', 'DB_PASSWORD', APPLICATION);
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-revisions-owner');
    revisions = new ConfigurationRevisions(app);
  });
  beforeEach(clear);
  afterAll(async () => {
    if (owner?.isInitialized) await clear();
    for (const source of [app, owner]) if (source?.isInitialized) await source.destroy();
  });

  describe('its draft', () => {
    it('is promoted in place by a publication, under the number it was drafted with and with what is on screen', async () => {
      await revisions.publish(slot());
      const draft = await revisions.saveDraft(slot({ payload: { v: 'saved' }, read: { revisions: [1], draftedAt: null } }));
      expect(draft).toMatchObject({ revision: 2, state: 'draft', payload: { v: 'saved' } });
      expect(await inForce()).toEqual([expect.objectContaining({ revision: 1 })]);

      const published = await revisions.publish(
        slot({ payload: { v: 'on screen' }, read: { revisions: [1], draftedAt: draft.draftedAt.getTime() } }),
      );

      expect(published).toEqual({ id: draft.id, revision: 2 });
      expect(await versions()).toEqual([
        { revision: 1, state: 'superseded', payload: { v: 1 }, created_by: OPERATOR },
        { revision: 2, state: 'published', payload: { v: 'on screen' }, created_by: OPERATOR },
      ]);
    });

    it('takes the number after a revision published past it meanwhile', async () => {
      await revisions.publish(slot());
      const draft = await revisions.saveDraft(slot({ read: { revisions: [1], draftedAt: null } }));
      await new ConfigurationPublisher(app).publish({ kind: KIND, scope: 'md', payload: { v: 'direct' } });

      const published = await revisions.publish(slot({ read: { revisions: [3], draftedAt: draft.draftedAt.getTime() } }));
      expect(published).toEqual({ id: draft.id, revision: 4 });
    });

    it('refuses a save, a publication and a giving-up made against a draft saved since, and leaves it as it was', async () => {
      const first = await revisions.saveDraft(slot());
      const second = await revisions.saveDraft(slot({ payload: { v: 'a colleague' }, read: { revisions: [], draftedAt: first.draftedAt.getTime() } }));
      const stale = { revisions: [], draftedAt: first.draftedAt.getTime() };

      for (const act of [
        () => revisions.saveDraft(slot({ read: stale })),
        () => revisions.saveDraft(slot({ read: NEVER_READ })),
        () => revisions.publish(slot({ read: stale })),
        () => revisions.discardDraft({ kind: KIND, scope: 'md', draftedAt: stale.draftedAt }),
      ]) {
        await expect(act()).rejects.toBeInstanceOf(ConfigurationReadingStaleError);
      }
      expect(await versions()).toEqual([expect.objectContaining({ state: 'draft', payload: { v: 'a colleague' } })]);

      expect(await revisions.discardDraft({ kind: KIND, scope: 'md', draftedAt: second.draftedAt.getTime() })).toBe(second.id);
      expect(await versions()).toEqual([]);
    });

    it('may be saved unreadable, and is refused at publication with nothing written', async () => {
      const unreadable = slot({ kind: FACTORS, scope: COUNTRY, payload: { label: '' } });
      const draft = await revisions.saveDraft(unreadable);
      await expect(
        revisions.publish({ ...unreadable, read: { revisions: [], draftedAt: draft.draftedAt.getTime() } }),
      ).rejects.toBeInstanceOf(ConfigurationPayloadRefusedError);
      expect(await inForce(FACTORS, COUNTRY)).toEqual([]);
    });
  });

  describe('its windows', () => {
    it('ends an open window on the day a revision starts inside it, keeping its version as it was published', async () => {
      await revisions.publish(slot({ validFrom: '2026-01-01' }));
      await revisions.publish(slot({ validFrom: '2027-01-01', read: { revisions: [1], draftedAt: null } }));

      expect(await inForce()).toEqual([
        { revision: 1, validity: '[2026-01-01,2027-01-01)', recorded: '[2026-01-01,)', state: 'published' },
        { revision: 2, validity: '[2027-01-01,)', recorded: '[2027-01-01,)', state: 'published' },
      ]);
    });

    it('announces an ended window as a replacement from that day, and one replaced whole with no day', async () => {
      const factors = (label: string, over: object) => slot({ kind: FACTORS, scope: COUNTRY, payload: factorSet(label), ...over });
      await revisions.publish(factors('2026.1', {}));
      await revisions.publish(factors('2027.1', { validFrom: '2027-01-01', read: { revisions: [1], draftedAt: null } }));
      await revisions.publish(factors('2027.2', { validFrom: '2027-01-01', read: { revisions: [1, 2], draftedAt: null } }));

      expect(await announced()).toEqual([
        { leaving: 1, entering: 2, from: '2027-01-01' },
        { leaving: 2, entering: 3, from: undefined },
      ]);
    });

    it('announces a promoted draft as it announces a revision written straight in, and a revert as the way back', async () => {
      const factors = (label: string, over: object) => slot({ kind: FACTORS, scope: COUNTRY, payload: factorSet(label), ...over });
      await revisions.publish(factors('2026.1', {}));
      const draft = await revisions.saveDraft(factors('2026.2', { read: { revisions: [1], draftedAt: null } }));
      expect(await announced()).toEqual([]);

      await revisions.publish(factors('2026.2', { read: { revisions: [1], draftedAt: draft.draftedAt.getTime() } }));
      await revisions.revert({ kind: FACTORS, scope: COUNTRY, revision: 2 });
      expect(await announced()).toEqual([
        { leaving: 1, entering: 2, from: undefined },
        { leaving: 2, entering: 1, from: undefined },
      ]);
    });

    it('ends an open window for a revision with an end of its own, leaving the days after that end to no revision', async () => {
      await revisions.publish(slot({ validFrom: '2026-01-01' }));
      await revisions.publish(slot({ validFrom: '2027-01-01', validTo: '2028-01-01', read: { revisions: [1], draftedAt: null } }));
      expect((await inForce()).map(({ validity }) => validity)).toEqual(['[2026-01-01,2027-01-01)', '[2027-01-01,2028-01-01)']);
    });

    it.each([
      ['a bounded window it starts inside', '2027-01-01', '2026-07-01', null],
      ['a bounded window it would swallow', '2027-01-01', null, null],
      ['a bounded window it would end inside', '2027-01-01', '2025-07-01', '2026-07-01'],
      ['an open window that starts the same day, with an end of its own', null, '2026-01-01', '2027-01-01'],
      ['an open window that starts after it', null, '2025-01-01', null],
      ['an open window it would swallow', null, null, null],
    ])('refuses to meet %s, naming the revision and writing nothing', async (_, heldTo, validFrom, validTo) => {
      await revisions.publish(slot({ validFrom: '2026-01-01', validTo: heldTo }));
      const refusal = revisions.publish(slot({ validFrom, validTo, read: { revisions: [1], draftedAt: null } }));

      await expect(refusal).rejects.toBeInstanceOf(ConfigurationWindowOverlapError);
      await expect(refusal).rejects.toMatchObject({ slot: { revision: 1 } });
      expect(await versions()).toHaveLength(1);
      expect((await inForce()).map(({ validity }) => validity)).toEqual([`[2026-01-01,${heldTo ?? ''})`]);
    });

    it('refuses a change made against revisions no longer in force', async () => {
      await revisions.publish(slot());
      await expect(revisions.publish(slot())).rejects.toBeInstanceOf(ConfigurationReadingStaleError);
      expect(await versions()).toHaveLength(1);
    });
  });

  describe('its revert', () => {
    it('puts back the revision before it in that window alone, after the window was ended by a later one', async () => {
      await revisions.publish(slot({ validFrom: '2026-01-01' }));
      await revisions.publish(slot({ validFrom: '2026-01-01', payload: { v: 'corrected' }, read: { revisions: [1], draftedAt: null } }));
      await revisions.publish(slot({ validFrom: '2027-01-01', read: { revisions: [2], draftedAt: null } }));

      expect(await revisions.revert({ kind: KIND, scope: 'md', revision: 2 })).toMatchObject({ revision: 1 });
      expect((await inForce()).map(({ revision, validity }) => [revision, validity])).toEqual([
        [1, '[2026-01-01,2027-01-01)'],
        [3, '[2027-01-01,)'],
      ]);
    });

    it('goes back to nothing from a later window’s first revision, whatever another window holds', async () => {
      await revisions.publish(slot({ validFrom: '2026-01-01' }));
      await revisions.publish(slot({ validFrom: '2026-01-01', payload: { v: 'corrected' }, read: { revisions: [1], draftedAt: null } }));
      await revisions.publish(slot({ validFrom: '2027-01-01', read: { revisions: [2], draftedAt: null } }));

      expect(await revisions.revert({ kind: KIND, scope: 'md', revision: 3 })).toBeNull();
      expect((await inForce()).map(({ revision }) => revision)).toEqual([2, 3]);
    });

    it('passes over a revision already gone back from', async () => {
      await revisions.publish(slot());
      await revisions.publish(slot({ read: { revisions: [1], draftedAt: null } }));
      await revisions.revert({ kind: KIND, scope: 'md', revision: 2 });
      await revisions.publish(slot({ read: { revisions: [1], draftedAt: null } }));

      expect(await revisions.revert({ kind: KIND, scope: 'md', revision: 3 })).toMatchObject({ revision: 1 });
    });

    it('answers nothing for a window’s first revision, and refuses one no longer in force', async () => {
      await revisions.publish(slot());
      expect(await revisions.revert({ kind: KIND, scope: 'md', revision: 1 })).toBeNull();
      await revisions.publish(slot({ read: { revisions: [1], draftedAt: null } }));
      await expect(revisions.revert({ kind: KIND, scope: 'md', revision: 1 })).rejects.toBeInstanceOf(ConfigurationReadingStaleError);
      expect((await inForce()).map(({ revision }) => revision)).toEqual([2]);
    });
  });

  /** Task 296: a preview asks what a change would take out of force, and must refuse what the change would. */
  describe('judged without being made', () => {
    it('answers what a publication would replace or end, and nothing where its window is free', async () => {
      const read = { revisions: [1], draftedAt: null };
      expect(await revisions.judgePublication(slot())).toBeNull();
      await revisions.publish(slot({ validFrom: '2026-01-01' }));

      const entering = { v: 'proposed' };
      expect(await revisions.judgePublication(slot({ validFrom: '2026-01-01', payload: entering, read }))).toEqual({ leavingRevision: 1, from: null, entering });
      expect(await revisions.judgePublication(slot({ validFrom: '2027-01-01', payload: entering, read }))).toEqual({ leavingRevision: 1, from: '2027-01-01', entering });

      // Judged twice and nothing moved: the window is still open, and one version is all there is.
      expect(await inForce()).toEqual([expect.objectContaining({ revision: 1, validity: '[2026-01-01,)' })]);
      expect(await versions()).toHaveLength(1);
      await expect(revisions.judgePublication(slot({ validFrom: '2025-01-01', read }))).rejects.toBeInstanceOf(ConfigurationWindowOverlapError);
      await expect(revisions.judgePublication(slot())).rejects.toBeInstanceOf(ConfigurationReadingStaleError);
      await expect(
        revisions.judgePublication(slot({ kind: FACTORS, scope: COUNTRY, payload: { label: '' } })),
      ).rejects.toBeInstanceOf(ConfigurationPayloadRefusedError);
    });

    it('answers what a revert would put back, and leaves the later revision in force', async () => {
      await revisions.publish(slot({ payload: { v: 'first' } }));
      expect(await revisions.judgeRevert({ kind: KIND, scope: 'md', revision: 1 })).toBeNull();
      await revisions.publish(slot({ payload: { v: 'second' }, read: { revisions: [1], draftedAt: null } }));

      expect(await revisions.judgeRevert({ kind: KIND, scope: 'md', revision: 2 })).toEqual({ leavingRevision: 2, from: null, entering: { v: 'first' } });
      expect((await inForce()).map(({ revision }) => revision)).toEqual([2]);
      await expect(revisions.judgeRevert({ kind: KIND, scope: 'md', revision: 1 })).rejects.toBeInstanceOf(ConfigurationReadingStaleError);
    });
  });

  /**
   * Shown rather than raced: two operators at once each need to see the other's commit, which holds only if every act
   * takes the slot's lock before it reads. The lock is taken here from outside, and each act is seen waiting for it.
   */
  it('makes each of its four acts wait for the slot', async () => {
    const holder = app.createQueryRunner();
    await holder.connect();
    await holder.startTransaction();
    await lockSlot(holder, { kind: KIND, scope: 'md' });

    let settled = 0;
    const acts = [
      revisions.saveDraft(slot()),
      revisions.publish(slot()),
      revisions.discardDraft({ kind: KIND, scope: 'md', draftedAt: 1 }),
      revisions.revert({ kind: KIND, scope: 'md', revision: 1 }),
    ].map((act) => act.then(() => (settled += 1), () => (settled += 1)));
    await waitersOnAdvisoryLocks(acts.length);
    expect(settled).toBe(0);

    await holder.commitTransaction();
    await holder.release();
    await Promise.all(acts);
    expect(settled).toBe(acts.length);
  });
});
