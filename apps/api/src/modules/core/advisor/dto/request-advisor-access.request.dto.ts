import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength, ValidateBy, ValidateIf, type ValidationArguments } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';
import { isAccessCodeShaped } from '../domain/access-code';

/** The longest code a person may type — twelve characters, their separators and stray spaces. A cost bound. */
const CODE_INPUT_MAX = 32;

/**
 * S-41's request (UC-198; tasks 116.7, 119.5): how the firm identifies the client (182/145) — **exactly one** of the
 * client's Organization Administrator's account address and the access code the client generated on S-16. Both or
 * neither is malformed: the address is required where no code came, and a code is refused beside an address.
 */
export class RequestAdvisorAccessRequestDto {
  @ApiPropertyOptional({
    format: 'email',
    maxLength: 320,
    description:
      'The account address of an administrator of the organization the firm asks to work for. Required unless a code ' +
      'is given, and refused beside one.',
  })
  @ValidateIf((dto: RequestAdvisorAccessRequestDto) => dto.code === undefined || dto.email !== undefined)
  @Trim()
  @IsEmail()
  @Length(1, 320)
  email?: string;

  @ApiPropertyOptional({
    maxLength: CODE_INPUT_MAX,
    example: 'K7MD-2QXP-9F3A',
    description:
      'The access code the organization generated — twelve characters, in any case, grouped or not. Single-use; refused ' +
      'beside an address.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(CODE_INPUT_MAX)
  @ValidateBy({
    name: 'isAccessCode',
    validator: {
      validate: (value: unknown) => typeof value === 'string' && isAccessCodeShaped(value),
      defaultMessage: () => 'code must be twelve characters of an access code',
    },
  })
  @ValidateBy({
    name: 'aloneOfEmail',
    validator: {
      validate: (_: unknown, args?: ValidationArguments) =>
        (args?.object as RequestAdvisorAccessRequestDto | undefined)?.email === undefined,
      defaultMessage: () => 'code must not be given with email',
    },
  })
  code?: string;
}
