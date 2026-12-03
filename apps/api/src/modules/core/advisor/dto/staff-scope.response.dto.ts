import { ApiProperty } from '@nestjs/swagger';

/** The clients a staff member may enter once a grant admits the firm (FR-191; task 116.6). None until set. */
export class StaffScopeResponseDto {
  @ApiProperty({ format: 'uuid' })
  accountId: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  clientOrganizationIds: string[];

  constructor(scope: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] }) {
    this.accountId = scope.accountId;
    this.clientOrganizationIds = [...scope.clientOrganizationIds];
  }
}
