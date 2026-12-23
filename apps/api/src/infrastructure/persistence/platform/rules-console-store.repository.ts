import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { OPEN_DRAFT_STATES, type OpenDraft } from '@api/infrastructure/configuration/configuration-drafts.service';
import { ConfigurationPayloadRefusedError } from '@api/infrastructure/configuration/configuration-payload-refused.error';
import { ConfigurationReadingStaleError } from '@api/infrastructure/configuration/configuration-reading-stale.error';
import { ConfigurationRevisions, EARLIER_IN_WINDOW } from '@api/infrastructure/configuration/configuration-revisions.service';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import { ConfigurationWindowOverlapError } from '@api/infrastructure/configuration/configuration-window-overlap.error';
import { EMISSION_FACTOR_SET_CONFIG_KIND } from '@api/modules/core/calculator/constants/calculator.constants';
import { DISCLOSURE_APPLICABILITY_CONFIG_KIND } from '@api/modules/core/disclosure/constants/disclosure.constants';
import { VALIDATION_RULE_SET_CONFIG_KIND } from '@api/modules/core/validation/constants/validation.constants';
import {
  RulesChangedError,
  RulesPayloadRefusedError,
  RulesWindowOverlapsError,
} from '@api/modules/platform/configuration/errors/rules-console.errors';
import type { RulesChangeJudge } from '@api/modules/platform/configuration/interfaces/rules-change-judge.interface';
import type { RulesConsoleStore } from '@api/modules/platform/configuration/interfaces/rules-console-store.interface';
import {
  RULE_FAMILY,
  type RuleDraft,
  type RuleFamily,
  type RuleFamilySet,
  type RuleRevision,
  type RuleRevisionInput,
  type RuleVersion,
} from '@api/modules/platform/configuration/models/rules-console.model';
import type { RuleLeaving } from '@api/modules/platform/configuration/models/rules-reach.model';
import { CORE_DATA_SOURCE } from '../data-source';

/** Each family's store kind — the one mapping between the console's word and the store's. */
const KIND_OF: Readonly<Record<RuleFamily, string>> = {
  [RULE_FAMILY.FACTOR_SET]: EMISSION_FACTOR_SET_CONFIG_KIND,
  [RULE_FAMILY.APPLICABILITY]: DISCLOSURE_APPLICABILITY_CONFIG_KIND,
  [RULE_FAMILY.VALIDATION_RULES]: VALIDATION_RULE_SET_CONFIG_KIND,
};

const FAMILY_OF = new Map<string, RuleFamily>(Object.entries(KIND_OF).map(([family, kind]) => [kind, family as RuleFamily]));

/**
 * `RULES_CONSOLE_STORE` (tasks 67.8, 295; §12.5.6's rows of both) — the three families' sets read straight from
 * `config.entry_*`, A-03's and A-04's arrangement, and every change through `ConfigurationRevisions`, against what its
 * author read. **The store's errors become this module's refusals here**, and the cache is polled after a change to
 * what is in force so this replica reads it at once.
 *
 * **It judges a change for a preview too** (task 296, `RULES_CHANGE_JUDGE`): the same store and the same refusals, so
 * a preview cannot admit what the act then refuses.
 */
@Injectable()
export class RulesConsoleStoreRepository implements RulesConsoleStore, RulesChangeJudge {
  constructor(
    @InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource,
    private readonly revisions: ConfigurationRevisions,
    private readonly configurationStore: ConfigurationStore,
  ) {}

  /** **What is in force is the schedule's to say**, never a version's state: a revert moves the pointer alone. */
  async sets(): Promise<readonly RuleFamilySet[]> {
    const kinds = Object.values(KIND_OF);
    const [slots, inForce] = await Promise.all([
      this.dataSource.query<SlotRow[]>(
        `SELECT v.kind, v.scope, coalesce(max(v.revision) FILTER (WHERE v.state <> ALL($2::config.entry_state[])), 0) + 1 AS next_revision,
                d.id AS draft_id, d.payload AS draft_payload, d.created_at AS drafted_at, a.email AS drafted_by,
                lower(d.validity)::text AS draft_starts, upper(d.validity)::text AS draft_ends
           FROM config.entry_version v
           LEFT JOIN config.entry_version d ON d.kind = v.kind AND d.scope = v.scope AND d.state = ANY($2::config.entry_state[])
           LEFT JOIN identity.admin_account a ON a.id = d.drafted_by
          WHERE v.kind = ANY($1::text[])
          GROUP BY v.kind, v.scope, d.id, a.email
          ORDER BY v.kind, v.scope`,
        [kinds, OPEN_DRAFT_STATES],
      ),
      this.dataSource.query<RevisionRow[]>(
        `SELECT s.kind, s.scope, v.revision, v.payload, v.published_at, earlier.revision AS reverts_to,
                lower(s.validity)::text AS starts, upper(s.validity)::text AS ends
           FROM config.entry_schedule s
           JOIN config.entry_version v ON v.id = s.version_id
           LEFT JOIN LATERAL (${EARLIER_IN_WINDOW}) earlier ON true
          WHERE s.kind = ANY($1::text[])
          ORDER BY s.kind, s.scope, lower(s.validity) NULLS FIRST`,
        [kinds],
      ),
    ]);
    return slots.flatMap((slot): RuleFamilySet[] => {
      const family = FAMILY_OF.get(slot.kind);
      if (family === undefined) return [];
      return [
        {
          family,
          scope: slot.scope,
          nextRevision: slot.next_revision,
          revisions: inForce.filter((row) => row.kind === slot.kind && row.scope === slot.scope).map(toRevision),
          draft: toDraft(slot),
        },
      ];
    });
  }

  async saveDraft(input: RuleRevisionInput): Promise<RuleDraft> {
    return this.refusing(async () => this.withAuthor(await this.revisions.saveDraft(toRequest(input))));
  }

  async discardDraft(input: { readonly family: RuleFamily; readonly scope: string; readonly draftedAt: number }): Promise<string> {
    return this.refusing(() =>
      this.revisions.discardDraft({ kind: KIND_OF[input.family], scope: input.scope, draftedAt: input.draftedAt }),
    );
  }

  async publish(input: RuleRevisionInput): Promise<RuleVersion> {
    return this.refusing(async () => {
      const published = await this.revisions.publish(toRequest(input));
      await this.configurationStore.poll();
      return published;
    });
  }

  async revert(input: { readonly family: RuleFamily; readonly scope: string; readonly revision: number }): Promise<RuleVersion | null> {
    return this.refusing(async () => {
      const reverted = await this.revisions.revert({ kind: KIND_OF[input.family], scope: input.scope, revision: input.revision });
      if (reverted !== null) await this.configurationStore.poll();
      return reverted;
    });
  }

  judgePublication(input: RuleRevisionInput): Promise<RuleLeaving | null> {
    return this.refusing(() => this.revisions.judgePublication(toRequest(input)));
  }

  judgeRevert(input: { readonly family: RuleFamily; readonly scope: string; readonly revision: number }): Promise<RuleLeaving | null> {
    return this.refusing(() =>
      this.revisions.judgeRevert({ kind: KIND_OF[input.family], scope: input.scope, revision: input.revision }),
    );
  }

  private async refusing<T>(act: () => Promise<T>): Promise<T> {
    try {
      return await act();
    } catch (error) {
      if (error instanceof ConfigurationPayloadRefusedError) throw new RulesPayloadRefusedError();
      if (error instanceof ConfigurationReadingStaleError) throw new RulesChangedError();
      if (error instanceof ConfigurationWindowOverlapError) throw new RulesWindowOverlapsError({ revision: error.slot.revision });
      throw error;
    }
  }

  /** The draft's author by address — the store answers an id, and the console names people. */
  private async withAuthor(draft: OpenDraft): Promise<RuleDraft> {
    const rows = await this.dataSource.query<{ email: string }[]>(`SELECT email FROM identity.admin_account WHERE id = $1`, [
      draft.draftedBy,
    ]);
    return {
      id: draft.id,
      payload: draft.payload,
      validFrom: draft.validFrom,
      validTo: draft.validTo,
      draftedAt: draft.draftedAt,
      draftedBy: rows[0]?.email ?? null,
    };
  }
}

interface SlotRow {
  kind: string;
  scope: string;
  next_revision: number;
  draft_id: string | null;
  draft_payload: Record<string, unknown> | null;
  drafted_at: Date | null;
  drafted_by: string | null;
  draft_starts: string | null;
  draft_ends: string | null;
}

interface RevisionRow {
  kind: string;
  scope: string;
  revision: number;
  payload: Record<string, unknown>;
  published_at: Date;
  reverts_to: number | null;
  starts: string | null;
  ends: string | null;
}

const toRevision = (row: RevisionRow): RuleRevision => ({
  revision: row.revision,
  validFrom: row.starts,
  validTo: row.ends,
  publishedAt: row.published_at,
  revertsTo: row.reverts_to,
  payload: row.payload,
});

const toDraft = (row: SlotRow): RuleDraft | null =>
  row.draft_id === null || row.draft_payload === null || row.drafted_at === null
    ? null
    : {
        id: row.draft_id,
        payload: row.draft_payload,
        validFrom: row.draft_starts,
        validTo: row.draft_ends,
        draftedAt: row.drafted_at,
        draftedBy: row.drafted_by,
      };

const toRequest = (input: RuleRevisionInput) => ({
  kind: KIND_OF[input.family],
  scope: input.scope,
  payload: input.payload,
  validFrom: input.validFrom,
  validTo: input.validTo,
  actorId: input.operatorId,
  read: input.read,
});
