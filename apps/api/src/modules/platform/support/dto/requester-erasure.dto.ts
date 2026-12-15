import { ApiProperty, PickType } from '@nestjs/swagger';
import { PERSONAL_DATA_CATEGORY, type PersonalDataCategory } from '../models/data-subject-request.model';
import type { RequesterErasurePreview } from '../models/requester-erasure.model';
import { RecordDataSubjectRequestDto } from './data-subject-request.dto';

const CATEGORIES = Object.values(PERSONAL_DATA_CATEGORY);

/**
 * What erasing a ticket's sender would do (task 197; FR-207; `architecture.md` §12.5.6's task-197 row) — categories and
 * organizations' names, and nothing of the person: A-22 already shows who wrote.
 */
export class RequesterErasurePreviewDto {
  @ApiProperty({ example: 'SR-000197', description: 'The ticket whose sender is meant.' })
  readonly reference: string;

  @ApiProperty({
    description:
      'Whether the ticket was sent signed in. Where it was not, whoever wrote only typed the address, and the request is ' +
      'confirmed by writing to it before anything is erased.',
  })
  readonly sentSignedIn: boolean;

  @ApiProperty({
    description: 'Whether an account sent the ticket, or is registered at its address. Without one, only what names the address goes.',
  })
  readonly hasAccount: boolean;

  @ApiProperty({ enum: CATEGORIES, isArray: true, description: 'The categories erased; empty where nothing is held to erase.' })
  readonly erases: readonly PersonalDataCategory[];

  @ApiProperty({
    enum: CATEGORIES,
    isArray: true,
    description: 'The categories kept to the end of their periods that still name the person — the ticket itself always.',
  })
  readonly keeps: readonly PersonalDataCategory[];

  @ApiProperty({
    type: String,
    isArray: true,
    description:
      'The organizations, by name, whose only administrator the person is while others are members. While there is one, ' +
      'the erasure is refused.',
  })
  readonly heldBackBy: readonly string[];

  @ApiProperty({
    type: String,
    isArray: true,
    description: 'The organizations, by name, whose only member the person is, which stay with nobody in them.',
  })
  readonly leavesEmpty: readonly string[];

  @ApiProperty({ description: 'Whether an erasure is already on record for this ticket, which refuses another.' })
  readonly recorded: boolean;

  constructor(preview: RequesterErasurePreview) {
    this.reference = preview.reference;
    this.sentSignedIn = preview.sentSignedIn;
    this.hasAccount = preview.hasAccount;
    this.erases = preview.erases;
    this.keeps = preview.keeps;
    this.heldBackBy = preview.heldBackBy;
    this.leavesEmpty = preview.leavesEmpty;
    this.recorded = preview.recorded;
  }
}

/** Whose account data to erase: the ticket's reference, and nothing that could aim it at anyone else (row (2)). */
export class EraseRequesterDto extends PickType(RecordDataSubjectRequestDto, ['reference'] as const) {}
