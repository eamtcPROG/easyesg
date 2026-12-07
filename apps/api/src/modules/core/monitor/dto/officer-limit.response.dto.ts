import { ApiProperty } from '@nestjs/swagger';

/** An officer's limit (FR-214 behaviour 5): null for none, which is every client. */
export class OfficerLimitResponseDto {
  @ApiProperty({ format: 'uuid' })
  accountId: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    nullable: true,
    description: 'The clients the officer follows; null for no limit, which is every client.',
  })
  clientOrganizationIds: string[] | null;

  constructor(limit: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] | null }) {
    this.accountId = limit.accountId;
    this.clientOrganizationIds = limit.clientOrganizationIds === null ? null : [...limit.clientOrganizationIds];
  }
}
