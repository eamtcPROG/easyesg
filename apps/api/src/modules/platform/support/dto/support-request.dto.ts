import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEmpty, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { SUPPORT_ATTACHMENT_MAX_FILES } from '@easyesg/validation';
import { FormBoolean } from '@api/app/decorators/form-boolean.decorator';
import { Trim } from '@api/app/decorators/trim.decorator';
import {
  SUPPORT_BROWSER_MAX_LENGTH,
  SUPPORT_MODULE_MAX_LENGTH,
  SUPPORT_NAME_MAX_LENGTH,
  SUPPORT_QUESTION_MAX_LENGTH,
} from '../constants/support.constants';
import { SUPPORT_TOPIC, type SupportTopic } from '../models/support-request.model';

/** Validate a field unless it was left out: `null` is a value, and refused by the rules beneath. */
const presentOrNull = (_: object, value: unknown): boolean => value !== undefined;

/**
 * S-34's request (task 77; UC-182, FR-212; `architecture.md` §12.5.6's task-77 row (3)). **A visitor's name and
 * address are optional on the wire and required of a visitor**: whether a session came is the guard's to know, so the
 * use case refuses a visitor who gave neither, and a signed-in reader's are ignored — the account's travel instead.
 * The lengths are cost bounds the table's `CHECK`s share, not rules about support.
 *
 * **The optional fields may be left out, never sent as `null`** (Stage 3's close review): `@IsOptional()` lets a
 * `null` past every other rule, and a visitor's `"email": null` reached the sender's window, whose key lower-cases the
 * address — a 500 on a public route. `presentOrNull` validates any value but `undefined`, so `null` is refused as the
 * string it is not.
 */
export class SubmitSupportRequestDto {
  @ApiProperty({
    enum: Object.values(SUPPORT_TOPIC),
    description: 'What the question is about — it decides only who at support reads it first.',
  })
  @IsIn(Object.values(SUPPORT_TOPIC))
  topic!: SupportTopic;

  @ApiProperty({ maxLength: SUPPORT_QUESTION_MAX_LENGTH, description: 'The question, in the reader’s own words.' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUPPORT_QUESTION_MAX_LENGTH)
  question!: string;

  @ApiProperty({ enum: LOCALES, description: 'The language support replies in.' })
  @IsIn(LOCALES)
  replyLocale!: Locale;

  @ApiPropertyOptional({
    maxLength: SUPPORT_NAME_MAX_LENGTH,
    description: 'A visitor’s name — required with no session; ignored with one, when the account’s travels instead.',
  })
  @ValidateIf(presentOrNull)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUPPORT_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    format: 'email',
    maxLength: 320,
    description: 'Where a visitor wants the reply — required with no session; ignored with one.',
  })
  @ValidateIf(presentOrNull)
  @Trim()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @ApiPropertyOptional({
    maxLength: SUPPORT_MODULE_MAX_LENGTH,
    example: 'B3',
    description:
      'The module of the standard the question is about, `B1` … `C9` — a signed-in member’s, and optional; ignored with no session.',
  })
  @ValidateIf(presentOrNull)
  @IsString()
  @MaxLength(SUPPORT_MODULE_MAX_LENGTH)
  module?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The report a signed-in member’s question is about (task 236) — optional; it must be one the active ' +
      'organization holds. Ignored with no session.',
  })
  @ValidateIf(presentOrNull)
  @IsUUID()
  reportId?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Let support read the named report, read-only, for 24 hours from sending (task 238) — an Organization ' +
      'Administrator’s alone, and only with `reportId`. As a multipart part, `true` or `false`. Ignored with no session.',
  })
  @ValidateIf(presentOrNull)
  @FormBoolean()
  @IsBoolean()
  grantSupportAccess?: boolean;

  @ApiPropertyOptional({
    maxLength: SUPPORT_BROWSER_MAX_LENGTH,
    example: 'Chrome 141 · Windows',
    description:
      'The browser the request was written in, as its name, major version and operating system (task 236) — a ' +
      'summary the web makes of the User-Agent, which itself is kept nowhere.',
  })
  @ValidateIf(presentOrNull)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUPPORT_BROWSER_MAX_LENGTH)
  browser?: string;

  /**
   * Described for the contract alone (task 237): the files arrive as multipart parts, which the parser takes off the
   * body before validation, so the property is never read, and a JSON body giving it a value is refused.
   *
   * **The two rules are load-bearing, and not for what they check.** A class field is an own property of every
   * instance under `useDefineForClassFields`, `undefined` or not, so `forbidNonWhitelisted` refused a field carrying
   * no rule on every request, JSON and multipart alike — `test/support-attachments.e2e-spec.ts`'s JSON case found it.
   */
  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', format: 'binary' },
    maxItems: SUPPORT_ATTACHMENT_MAX_FILES,
    description:
      'A member’s files, sent as multipart — up to five, 20 MB together: PDF, PNG, JPEG, WebP, XLSX, XLS, ODS or ' +
      'CSV, judged by their contents. Refused from a visitor.',
  })
  @IsOptional()
  @IsEmpty()
  readonly attachments?: never;
}

/** What a reader is shown once a request is sent: the reference they quote. */
export class SupportRequestReceiptDto {
  @ApiProperty({
    example: 'SR-000042',
    description: 'The request’s reference — `SR-` and six digits — which support’s reply carries.',
  })
  readonly reference: string;

  constructor(receipt: { readonly reference: string }) {
    this.reference = receipt.reference;
  }
}
