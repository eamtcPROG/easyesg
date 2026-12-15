import { Module } from '@nestjs/common';
import { METERING_STREAM } from '@api/contracts/metering.port';
import { MeteringStreamRepository } from '@api/infrastructure/persistence/platform/metering-stream.repository';

/**
 * `platform/metering` — FR-105
 *
 * Append-only event stream. Lives in `audit`, not `billing`, so it keeps flowing with BILLING_ENABLED=false.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **The stream's writer is provided here since task 62.4, in both modes, and exported**: `core/disclosure`'s wizard
 * writes record a report's first value saved on the request tier, and `core/export`'s settlement records a completed
 * export on the worker (`architecture.md` §12.5.6's task-62 row). Its readers — 62.3's counters and 69.1's adoption
 * metrics — are not built.
 */
@Module({
  providers: [{ provide: METERING_STREAM, useClass: MeteringStreamRepository }],
  exports: [METERING_STREAM],
})
export class MeteringModule {}
