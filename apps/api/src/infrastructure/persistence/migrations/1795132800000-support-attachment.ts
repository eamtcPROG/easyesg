import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A member's files on a support request (task 237; FR-212; `architecture.md` §12.5.6's task-237 row).
 *
 * **One row per file, its bytes in object storage** under `support-attachments/<id>` — the id the request tier mints
 * before it stores the object, so the row and the object name each other with no column for the key. Written with its
 * request, in the same transaction, `pending`; **the worker judges it once**, `clean`, `infected` or `unchecked` — the
 * last where the scanner could not be reached by the job's final attempt — and deletes the object of any but a clean
 * one. `judged_at` is set exactly when the verdict is.
 *
 * **It goes with its request** (§12.5.7): the cascade from `identity.support_request`, whose nightly purge deletes the
 * objects first. `esg_app` records a file and reads one to serve its link; `esg_worker` reads and judges, and its
 * `UPDATE` reaches the verdict's two columns alone. The kinds are the database's own copy of
 * `@easyesg/validation`'s `SUPPORT_ATTACHMENT_KIND`, the bounds of its limits — literals, a migration being frozen
 * history.
 */
export class SupportAttachment1795132800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE identity.support_attachment (
        id          uuid        PRIMARY KEY,
        request_id  uuid        NOT NULL REFERENCES identity.support_request(id) ON DELETE CASCADE,
        position    smallint    NOT NULL,
        file_name   text        NOT NULL,
        kind        text        NOT NULL,
        byte_size   integer     NOT NULL,
        verdict     text        NOT NULL DEFAULT 'pending',
        judged_at   timestamptz,

        CONSTRAINT support_attachment_position_unique UNIQUE (request_id, position),
        CONSTRAINT support_attachment_position_bounded CHECK (position BETWEEN 0 AND 4),
        CONSTRAINT support_attachment_name_bounded CHECK (char_length(file_name) BETWEEN 1 AND 255),
        CONSTRAINT support_attachment_kind_known
          CHECK (kind IN ('pdf', 'png', 'jpeg', 'webp', 'xlsx', 'xls', 'ods', 'csv')),
        CONSTRAINT support_attachment_size_bounded CHECK (byte_size BETWEEN 1 AND 20971520),
        CONSTRAINT support_attachment_verdict_known CHECK (verdict IN ('pending', 'clean', 'infected', 'unchecked')),
        CONSTRAINT support_attachment_judged_with_verdict CHECK ((verdict = 'pending') = (judged_at IS NULL))
      )
    `);

    await queryRunner.query(`GRANT SELECT, INSERT ON identity.support_attachment TO esg_app`);
    await queryRunner.query(`GRANT SELECT ON identity.support_attachment TO esg_worker`);
    await queryRunner.query(`GRANT UPDATE (verdict, judged_at) ON identity.support_attachment TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE identity.support_attachment`);
  }
}
