import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, QueryRunner } from 'typeorm';
import { CORE_DATA_SOURCE } from '../persistence/data-source';
import { openDraftOf, writeDraft, type OpenDraft } from './configuration-drafts.service';
import { ConfigurationReadingStaleError, STALE_READING } from './configuration-reading-stale.error';
import {
  announceReplacement,
  flipSlot,
  moveSlotBack,
  putInForce,
  refuseUnreadable,
  slotInForce,
  type PublishedVersion,
} from './configuration-slot';
import { lockSlot, windowLiteral } from './configuration-sql';
import { inTransaction } from './configuration-transaction';
import { endWindow, windowMet } from './configuration-window';

interface Slot {
  readonly kind: string;
  readonly scope: string;
}

/** What an editor read of a slot, and what every change it makes is made against. */
export interface SlotReading {
  /** The revisions in force, over every window of the scope, in any order. */
  readonly revisions: readonly number[];
  /** When the open draft was last saved, epoch milliseconds; null where there was none. */
  readonly draftedAt: number | null;
}

export interface RevisionRequest extends Slot {
  readonly payload: Record<string, unknown>;
  /** Inclusive start and exclusive end, as calendar days; null for a window open on that side. */
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly actorId: string;
  readonly read: SlotReading;
}

/** What a change would take out of force, and what would stand in its place — a preview's answer (task 296). */
export interface RevisionLeaving {
  readonly leavingRevision: number;
  /** The day it leaves from, where a later revision only ends its window; null where it leaves the whole of it. */
  readonly from: string | null;
  readonly entering: Record<string, unknown>;
}

/**
 * **A slot worked on a revision at a time** (task 295; FR-71 … FR-73; `architecture.md` §12.5.6's task-295 row): one
 * draft shared by the operators who may publish it, published in place, and a revision reverted.
 *
 * **Beside `ConfigurationPublisher` and `ConfigurationDrafts`, not inside them**, because two rules hold here and
 * nowhere else. *Every change names what was read* — the revisions in force and the draft's last save — so a colleague's
 * draft is refused rather than overwritten, where A-03's last save wins. And *a revision may end an open window*: one
 * that starts inside a published window with no end closes it on that day.
 *
 * **The closed window's version is not restated**, unlike `openWindow`'s: the schedule row narrows and the version keeps
 * its number and the window it recorded, so a calculation pinned to that revision still reads the set it used (DR-4).
 * That is why a revert finds its slot by the day it starts.
 *
 * **A publication and a revert may each be judged without being made** (task 296; §12.5.6's task-296 row (6)): the same
 * refusals in the same order, under the same lock, and the revision that would leave in place of a write.
 */
@Injectable()
export class ConfigurationRevisions {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  /** The slot's draft saved, incomplete or whole: the kind's rule judges it at publication, not here. */
  async saveDraft(request: RevisionRequest): Promise<OpenDraft> {
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      await refuseStale(runner, request);
      return writeDraft(runner, request);
    });
  }

  /**
   * The draft given up; answers the version dropped, which an audit row names. Judged against the draft alone — what is
   * in force has no part in it.
   */
  async discardDraft(request: Slot & { readonly draftedAt: number }): Promise<string> {
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      const draft = await openDraftOf(runner, request);
      if (draft?.draftedAt.getTime() !== request.draftedAt) {
        throw new ConfigurationReadingStaleError({ kind: request.kind, scope: request.scope, moved: STALE_READING.DRAFT });
      }
      await runner.query(`DELETE FROM config.entry_version WHERE id = $1`, [draft.id]);
      return draft.id;
    });
  }

  /**
   * The payload put in force for its window. The open draft, where there is one, **is** what is published, promoted in
   * place under the number it was drafted with; with none, a version is written. A window already held is replaced; an
   * open window this one starts inside is ended first; any other overlap is refused.
   */
  async publish(request: RevisionRequest): Promise<PublishedVersion> {
    refuseUnreadable(request);
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      const draft = await refuseStale(runner, request);
      const met = await windowMet(runner, request);
      const ended = met === null || met.same ? null : met;
      if (ended !== null) {
        await endWindow(runner, { kind: request.kind, scope: request.scope, validity: ended.validity, on: request.validFrom });
      }
      const published =
        draft === null
          ? await putInForce(runner, { entry: request, publicationId: null })
          : await promoteDraft(runner, { request, draftId: draft.id });
      if (ended !== null && request.validFrom !== null) {
        await announceReplacement(runner, {
          kind: request.kind,
          replaced: {
            scope: request.scope,
            leavingRevision: ended.revision,
            enteringRevision: published.revision,
            from: request.validFrom,
          },
        });
      }
      return published;
    });
  }

  /** What `publish` would take out of force, refused where it would be; null where the window is free. */
  async judgePublication(request: RevisionRequest): Promise<RevisionLeaving | null> {
    refuseUnreadable(request);
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      await refuseStale(runner, request);
      const met = await windowMet(runner, request);
      if (met === null) return null;
      return { leavingRevision: met.revision, from: met.same ? null : request.validFrom, entering: request.payload };
    });
  }

  /**
   * One step back (NFR-85, UX-123): the window `revision` is in force for returns to the version in force there before
   * it. Null where it is the first of its window, which a revert cannot undo — a correction is its compensation.
   */
  async revert(request: Slot & { readonly revision: number }): Promise<PublishedVersion | null> {
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      const back = await stepBack(runner, request);
      if (back === null) return null;
      const target = { id: back.earlier.id, revision: back.earlier.revision };
      await moveSlotBack(runner, { kind: request.kind, scope: request.scope, slot: back.slot, target });
      return target;
    });
  }

  /** What `revert` would take out of force, refused where it would be; null where there is none before it. */
  async judgeRevert(request: Slot & { readonly revision: number }): Promise<RevisionLeaving | null> {
    return inTransaction(this.dataSource, async (runner) => {
      await lockSlot(runner, request);
      const back = await stepBack(runner, request);
      return back === null ? null : { leavingRevision: back.slot.revision, from: null, entering: back.earlier.payload };
    });
  }
}

/**
 * The version in force in a window before the one there now: the latest below it that was superseded in a window
 * starting the same day. Correlated on `s` and `v`, a schedule row and its version — the one statement of what a revert
 * goes back to, which A-05's read asks as well, so the control is offered exactly where the act succeeds.
 */
export const EARLIER_IN_WINDOW = `
  SELECT e.id, e.revision, e.payload FROM config.entry_version e
   WHERE e.kind = s.kind AND e.scope = s.scope AND e.state = 'superseded' AND e.revision < v.revision
     AND e.validity IS NOT NULL AND lower(e.validity) IS NOT DISTINCT FROM lower(s.validity)
   ORDER BY e.revision DESC LIMIT 1`;

/** The slot is as it was read, or the change is refused; answers its open draft, read under the lock. */
async function refuseStale(runner: QueryRunner, request: Slot & { readonly read: SlotReading }): Promise<OpenDraft | null> {
  const { kind, scope } = request;
  const rows = (await runner.query(
    `SELECT v.revision FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
      WHERE s.kind = $1 AND s.scope = $2`,
    [kind, scope],
  )) as { revision: number }[];
  const inForce = new Set(rows.map((row) => row.revision));
  const read = new Set(request.read.revisions);
  if (inForce.size !== read.size || [...inForce].some((revision) => !read.has(revision))) {
    throw new ConfigurationReadingStaleError({ kind, scope, moved: STALE_READING.REVISIONS });
  }
  const draft = await openDraftOf(runner, request);
  if ((draft?.draftedAt.getTime() ?? null) !== request.read.draftedAt) {
    throw new ConfigurationReadingStaleError({ kind, scope, moved: STALE_READING.DRAFT });
  }
  return draft;
}

/**
 * The window `revision` is in force for and the version a revert puts back there. Refused where the revision is no
 * longer in force; null where it is the first of its window.
 */
async function stepBack(
  runner: QueryRunner,
  request: Slot & { readonly revision: number },
): Promise<{
  readonly slot: { readonly validity: string; readonly revision: number };
  readonly earlier: PublishedVersion & { readonly payload: Record<string, unknown> };
} | null> {
  const { kind, scope } = request;
  const slots = (await runner.query(
    `SELECT s.validity::text AS validity, v.revision,
            earlier.id AS earlier_id, earlier.revision AS earlier_revision, earlier.payload AS earlier_payload
       FROM config.entry_schedule s
       JOIN config.entry_version v ON v.id = s.version_id
       LEFT JOIN LATERAL (${EARLIER_IN_WINDOW}) earlier ON true
      WHERE s.kind = $1 AND s.scope = $2 AND v.revision = $3`,
    [kind, scope, request.revision],
  )) as {
    validity: string;
    revision: number;
    earlier_id: string | null;
    earlier_revision: number | null;
    earlier_payload: Record<string, unknown> | null;
  }[];
  if (slots.length === 0) throw new ConfigurationReadingStaleError({ kind, scope, moved: STALE_READING.REVISIONS });
  const [{ validity, revision, earlier_id: id, earlier_revision: earlier, earlier_payload: payload }] = slots;
  if (id === null || earlier === null || payload === null) return null;
  return { slot: { validity, revision }, earlier: { id, revision: earlier, payload } };
}

/**
 * The open draft published in place with what the operator has on screen, under the number it was drafted with — or the
 * one after the last published since, where the seed or another path published directly meanwhile.
 */
async function promoteDraft(
  runner: QueryRunner,
  input: { readonly request: RevisionRequest; readonly draftId: string },
): Promise<PublishedVersion> {
  const { request, draftId } = input;
  const validity = windowLiteral({ from: request.validFrom, to: request.validTo });
  const previous = await slotInForce(runner, { kind: request.kind, scope: request.scope, validity });
  const [{ next: revision }] = (await runner.query(
    `SELECT coalesce(max(revision), 0) + 1 AS next FROM config.entry_version
      WHERE kind = $1 AND scope = $2 AND id <> $3`,
    [request.kind, request.scope, draftId],
  )) as { next: number }[];
  await runner.query(
    `UPDATE config.entry_version
        SET state = 'published', revision = $2, payload = $3::jsonb, validity = $4::daterange,
            published_at = now(), created_by = $5
      WHERE id = $1`,
    [draftId, revision, JSON.stringify(request.payload), validity, request.actorId],
  );
  await flipSlot(runner, {
    kind: request.kind,
    scope: request.scope,
    validity,
    previous,
    versionId: draftId,
    revision,
    announcesChange: true,
  });
  return { id: draftId, revision };
}
