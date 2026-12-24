import { ApiProperty, PickType } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import type { MemberExportFile } from '../models/member-export.model';
import { RecordDataSubjectRequestDto } from './data-subject-request.dto';

/**
 * The file a member's export is (task 198; FR-207 behaviour 10, NFR-28; `architecture.md` §12.5.6's task-198 row (3)),
 * documented here because the console writes it as it arrives. **Its instants are ISO 8601 text**, where every other
 * instant on this wire is an epoch integer: they are the file's content, for whoever the person takes it to.
 */
const FILE_INSTANT = { type: String, format: 'date-time' } as const;
const WORDED = 'in the file’s language';

class MemberExportProfileDto {
  @ApiProperty({ format: 'email' })
  readonly email!: string;

  @ApiProperty({ type: String, nullable: true })
  readonly givenName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  readonly familyName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  readonly jobTitle!: string | null;

  @ApiProperty({ type: String, nullable: true })
  readonly phone!: string | null;

  @ApiProperty({ enum: LOCALES })
  readonly interfaceLanguage!: Locale;

  @ApiProperty({ enum: LOCALES })
  readonly messageLanguage!: Locale;

  @ApiProperty({ enum: LOCALES })
  readonly exportLanguage!: Locale;

  @ApiProperty({ description: `Light, dark or as the device, as the person chose, worded ${WORDED}.` })
  readonly appearance!: string;

  @ApiProperty({ ...FILE_INSTANT, description: 'When the account was registered, UTC.' })
  readonly registeredAt!: string;

  @ApiProperty({ ...FILE_INSTANT, nullable: true, description: 'When the address was confirmed, UTC.' })
  readonly emailConfirmedAt!: string | null;
}

class MemberExportMembershipDto {
  @ApiProperty({ description: 'The organization, by name.' })
  readonly organization!: string;

  @ApiProperty({ description: `The role held, worded ${WORDED}.` })
  readonly role!: string;

  @ApiProperty({ ...FILE_INSTANT, description: 'When the membership began, UTC.' })
  readonly from!: string;

  @ApiProperty({ ...FILE_INSTANT, nullable: true, description: 'When it ended, UTC; null while it stands.' })
  readonly until!: string | null;
}

class MemberExportChangeDto {
  @ApiProperty({ ...FILE_INSTANT, description: 'When the change was made, UTC.' })
  readonly at!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The organization it was made in, by name; null where it is no longer on the platform.',
  })
  readonly organization!: string | null;

  @ApiProperty({ description: `The kind of thing changed, worded ${WORDED}. Never which one, nor what was typed.` })
  readonly record!: string;

  @ApiProperty({ description: `Whether it was added, changed or removed, worded ${WORDED}.` })
  readonly action!: string;
}

export class MemberExportFileDto implements MemberExportFile {
  @ApiProperty({ ...FILE_INSTANT, description: 'When the file was made, UTC.' })
  readonly generatedAt!: string;

  @ApiProperty({ enum: LOCALES, description: 'The language its worded values are in: the one the person’s mail is written in.' })
  readonly language!: Locale;

  @ApiProperty({ type: MemberExportProfileDto })
  readonly profile!: MemberExportProfileDto;

  @ApiProperty({ type: MemberExportMembershipDto, isArray: true, description: 'Every membership held, ended ones included, oldest first.' })
  readonly memberships!: readonly MemberExportMembershipDto[];

  @ApiProperty({ type: MemberExportChangeDto, isArray: true, description: 'Every change attributed to the person, oldest first.' })
  readonly changes!: readonly MemberExportChangeDto[];
}

/** What an export answers: the record that stands for the request, and the file to send the person. */
export class MemberExportDto {
  @ApiProperty({ format: 'uuid', description: 'The request’s record: the one this export wrote, or the one an earlier export did.' })
  readonly id: string;

  @ApiProperty({ example: 'SR-000198', description: 'The ticket whose sender’s data this is.' })
  readonly reference: string;

  @ApiProperty({ example: 'easyesg-SR-000198.json', description: 'What to name the file; it names no person.' })
  readonly fileName: string;

  @ApiProperty({ type: MemberExportFileDto })
  readonly file: MemberExportFileDto;

  constructor(made: {
    readonly recordId: string;
    readonly reference: string;
    readonly fileName: string;
    readonly file: MemberExportFile;
  }) {
    this.id = made.recordId;
    this.reference = made.reference;
    this.fileName = made.fileName;
    this.file = made.file;
  }
}

/** Whose data to export: the ticket's reference, and nothing that could aim it at anyone else (row (2)). */
export class ExportMemberDataDto extends PickType(RecordDataSubjectRequestDto, ['reference'] as const) {}
