import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { APPEARANCE, type Appearance } from '../models/account.model';

/** The account menu's *Appearance* on the wire (task 288; FR-9) — the choice sent, and the choice as it now stands. */

const DESCRIPTION =
  'How the signed-in screens are drawn: `light`, `dark`, or `automatic`, which follows the device’s own scheme.';

export class ChooseAppearanceRequestDto {
  @ApiProperty({ enum: Object.values(APPEARANCE), description: DESCRIPTION })
  @IsIn(Object.values(APPEARANCE))
  appearance!: Appearance;
}

export class AppearanceResponseDto {
  @ApiProperty({ enum: Object.values(APPEARANCE), description: DESCRIPTION })
  appearance: Appearance;

  constructor(appearance: Appearance) {
    this.appearance = appearance;
  }
}
