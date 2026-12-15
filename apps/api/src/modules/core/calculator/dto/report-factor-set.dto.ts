import { ApiProperty } from '@nestjs/swagger';
import type { FactorSet } from '../models/factor-set.model';

/**
 * The factor set a report's figures use (task 236; `architecture.md` §12.5.6's task-236 row (3)): the latest run's
 * pinned set, else the set in force for the period's start — what S-34 shows a member before a support request is sent.
 */
export class ReportFactorSetDto {
  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026.1',
    description:
      'The set’s label, as S-09 names it — the latest calculator run’s, else the set in force for the period’s start; ' +
      'null where neither is readable.',
  })
  readonly label: string | null;

  constructor(factorSet: FactorSet | null) {
    this.label = factorSet?.label ?? null;
  }
}
