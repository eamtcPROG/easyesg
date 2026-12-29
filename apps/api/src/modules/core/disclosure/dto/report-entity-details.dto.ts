import { PickType } from '@nestjs/swagger';
import { UpdateReportingEntityRequestDto } from '@api/modules/core/entity/dto/reporting-entity.dto';

/**
 * What the company's record lacks and its first report may bring (task 314; §12.5.6's task-314 row (1)) — the three
 * fields **picked from the entity's own edit**, so each arrives here under the shape `PATCH /entities/{id}` holds it to
 * and a change of one is a change of both. A module of its own because the report's request is the only thing it serves.
 */
export class ReportEntityDetailsRequestDto extends PickType(UpdateReportingEntityRequestDto, [
  'idno',
  'legalForm',
  'naceCodes',
] as const) {}
