import type { QueryRunner } from 'typeorm';
import { writeOutboxEvent } from '../outbox/outbox-writer';
import { ruleFor, type SlotReplaced } from './configuration-kind-rules';
import { ConfigurationPayloadRefusedError } from './configuration-payload-refused.error';
import { ConfigurationRevisionMismatchError } from './configuration-revision-mismatch.error';
import { nextRevision, windowLiteral } from './configuration-sql';

/**
 * What putting a version in force is, statement by statement — the payload judged, the slot read, the version written,
 * the pointer flipped and the change announced — each under the slot's lock, which the caller holds.
 *
 * **Shared by the two services that publish** (task 295): `ConfigurationPublisher`, which publishes for a window as it
 * was read, and `ConfigurationRevisions`, which publishes a draft and may end an open window first. One copy, so a
 * publication announces the same events and retires its predecessor the same way whichever wrote it.
 */

export interface PublishRequest {
  kind: string;
  scope: string;
  payload: Record<string, unknown>;
  /** Inclusive start. Omit for an artefact that is simply in force from now (AD-4's undated kinds). */
  validFrom?: string | null;
  /** Exclusive end. Omit for an open-ended range. */
  validTo?: string | null;
  actorId?: string | null;
  /**
   * The revision the caller read as in force for this slot — 0 where it read none. When given, a slot holding
   * any other revision refuses the publication with `ConfigurationRevisionMismatchError` rather than
   * overwriting a change the caller never saw (task 67.11, A-18). Omit it where no person edited a reading:
   * the seed loader compares payloads instead.
   */
  expectedRevision?: number;
  /**
   * Whether the kind's `changed` event is written — always, but for a caller that runs what follows the change itself
   * before it is done: the seed loader, whose entrypoint keeps the energy worksheet in step after it publishes (task
   * 266; §12.5.6's task-266 row (a)), so a fresh stack's outbox holds no row a worker would only repeat. A `replaced`
   * event is written whatever this says: the notices it raises are the worker's alone.
   */
  announcesChange?: boolean;
}

/** A version just put in force: its id, which an audit row can name, and its revision. */
export interface PublishedVersion {
  readonly id: string;
  readonly revision: number;
}

/** A payload no reader could use, refused before anything is written (task 37.4). */
export function refuseUnreadable(request: Pick<PublishRequest, 'kind' | 'scope' | 'payload'>): void {
  const reason = ruleFor(request.kind).refusal?.(request.payload) ?? null;
  if (reason !== null) {
    throw new ConfigurationPayloadRefusedError({ kind: request.kind, scope: request.scope, reason });
  }
}

export interface SlotInForce {
  readonly versionId: string;
  readonly revision: number;
}

/**
 * The version in force for one window of a slot, read under the slot's lock — and the caller's expected revision
 * checked against it (task 67.11).
 */
export async function slotInForce(
  runner: QueryRunner,
  slot: { readonly kind: string; readonly scope: string; readonly validity: string; readonly expectedRevision?: number },
): Promise<SlotInForce | null> {
  // The existence check comes first rather than relying on an UPDATE that matches nothing: `bump_store_version` is a
  // **statement**-level trigger, so it fires even when the statement touches no rows, and an empty UPDATE would move
  // the store version and invalidate every replica's cache for a change that did not happen.
  const rows = (await runner.query(
    `SELECT s.version_id, v.revision
       FROM config.entry_schedule s
       JOIN config.entry_version v ON v.id = s.version_id
      WHERE s.kind = $1 AND s.scope = $2 AND s.validity = $3::daterange`,
    [slot.kind, slot.scope, slot.validity],
  )) as { version_id: string; revision: number }[];
  const inForce = rows.length === 0 ? null : { versionId: rows[0].version_id, revision: rows[0].revision };

  if (slot.expectedRevision !== undefined && (inForce?.revision ?? 0) !== slot.expectedRevision) {
    throw new ConfigurationRevisionMismatchError({
      kind: slot.kind,
      scope: slot.scope,
      expected: slot.expectedRevision,
      inForce: inForce?.revision ?? 0,
    });
  }
  return inForce;
}

/**
 * The pointer flip, and it is literally that: an UPDATE of `version_id` on the slot, which is what makes revert the same
 * operation in reverse (AD-4, NFR-85). It also means the schedule needs no DELETE grant. The predecessor is retired
 * only after the successor is in force, so there is no instant at which the slot has no published version; a
 * publication over an occupied window announces the replacement (task 37.3), and every flip announces the change, an
 * empty window's included, unless the caller follows it up itself (task 266).
 */
export async function flipSlot(
  runner: QueryRunner,
  input: {
    readonly kind: string;
    readonly scope: string;
    readonly validity: string;
    readonly previous: SlotInForce | null;
    readonly versionId: string;
    readonly revision: number;
    readonly announcesChange: boolean;
  },
): Promise<void> {
  if (input.announcesChange) await announceChange(runner, { kind: input.kind, scope: input.scope });
  if (input.previous !== null) {
    await runner.query(
      `UPDATE config.entry_schedule SET version_id = $4
        WHERE kind = $1 AND scope = $2 AND validity = $3::daterange`,
      [input.kind, input.scope, input.validity, input.versionId],
    );
    await runner.query(`UPDATE config.entry_version SET state = 'superseded' WHERE id = $1 AND state = 'published'`, [
      input.previous.versionId,
    ]);
    await announceReplacement(runner, {
      kind: input.kind,
      replaced: { scope: input.scope, leavingRevision: input.previous.revision, enteringRevision: input.revision },
    });
  } else {
    await runner.query(
      `INSERT INTO config.entry_schedule (kind, scope, validity, version_id) VALUES ($1, $2, $3::daterange, $4)`,
      [input.kind, input.scope, input.validity, input.versionId],
    );
  }
}

/**
 * Writes the next revision of a slot as published and puts it in force — under the slot's lock, which the caller
 * holds. The window is recorded on the version as well as on the slot (task 37.2): it is what lets a revert find the
 * one slot this version was published for, in a scope that holds several.
 */
export async function putInForce(
  runner: QueryRunner,
  input: { readonly entry: PublishRequest; readonly publicationId: string | null },
): Promise<PublishedVersion> {
  const { entry } = input;
  const validity = windowLiteral({ from: entry.validFrom, to: entry.validTo });
  const previous = await slotInForce(runner, { ...entry, validity });
  const revision = await nextRevision(runner, entry);

  const [inserted] = (await runner.query(
    `INSERT INTO config.entry_version
       (kind, scope, revision, state, payload, created_by, published_at, validity, publication_id)
     VALUES ($1, $2, $3, 'published', $4::jsonb, $5, now(), $6::daterange, $7)
     RETURNING id`,
    [
      entry.kind,
      entry.scope,
      revision,
      JSON.stringify(entry.payload),
      entry.actorId ?? null,
      validity,
      input.publicationId,
    ],
  )) as { id: string }[];

  await flipSlot(runner, {
    kind: entry.kind,
    scope: entry.scope,
    validity,
    previous,
    versionId: inserted.id,
    revision,
    announcesChange: entry.announcesChange ?? true,
  });
  return { id: inserted.id, revision };
}

/**
 * A slot moved back to an earlier version of itself (NFR-85) — the pointer alone, the later version left published and
 * untouched, so a forward flip is available again without republishing anything. **A revert is a replacement too**: the
 * revision leaving is the one the slot held (task 37.3).
 */
export async function moveSlotBack(
  runner: QueryRunner,
  input: {
    readonly kind: string;
    readonly scope: string;
    readonly slot: { readonly validity: string; readonly revision: number };
    readonly target: { readonly id: string; readonly revision: number };
  },
): Promise<void> {
  const { kind, scope } = input;
  await runner.query(
    `UPDATE config.entry_schedule SET version_id = $4 WHERE kind = $1 AND scope = $2 AND validity = $3::daterange`,
    [kind, scope, input.slot.validity, input.target.id],
  );
  await announceReplacement(runner, {
    kind,
    replaced: { scope, leavingRevision: input.slot.revision, enteringRevision: input.target.revision },
  });
  await announceChange(runner, { kind, scope });
}

/**
 * The kind's replacement event, where it names one, as a platform outbox row on the change's own transaction (P-8): it
 * commits with the new revision in force or not at all. It belongs to no organization — which ones a change reaches is
 * the handler's to find.
 */
export async function announceReplacement(
  runner: QueryRunner,
  change: { readonly kind: string; readonly replaced: SlotReplaced },
): Promise<void> {
  const eventType = ruleFor(change.kind).replaced;
  if (eventType === undefined) return;
  await writeOutboxEvent(runner, { eventType, payload: { ...change.replaced }, organizationId: null });
}

/**
 * The kind's change event, where it names one — written for every change of a slot's schedule, on the change's own
 * transaction, so what follows the kind is told of a publication into an empty window too (task 266). It carries the
 * scope alone: the handler reads the schedule again rather than trusting a payload to say what is in force.
 */
export async function announceChange(runner: QueryRunner, change: { readonly kind: string; readonly scope: string }): Promise<void> {
  const eventType = ruleFor(change.kind).changed;
  if (eventType === undefined) return;
  await writeOutboxEvent(runner, { eventType, payload: { scope: change.scope }, organizationId: null });
}
