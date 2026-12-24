import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { DISCLOSURE_KIND, type DisclosureKind } from '@api/contracts/taxonomy-registry.port';
import type { RulesVocabulary } from '../models/rules-vocabulary.model';

/** What A-05's tables name things with (task 295) — every name in the operator's language, every key for the rule alone. */
export class NamedKeyDto {
  @ApiProperty({ description: 'As a rule stores it.' }) readonly key!: string;
  @ApiProperty() readonly name!: string;
}

export class NamedMemberDto extends NamedKeyDto {
  @ApiProperty({ description: 'The same member as a threshold names it.' }) readonly qualified!: string;
}

export class MemberListDto {
  @ApiProperty() readonly key!: string;
  @ApiProperty({ type: [NamedMemberDto] }) readonly members!: readonly NamedMemberDto[];
}

export class SectorSectionDto extends NamedKeyDto {
  @ApiProperty({ example: 'C', description: 'The section’s letter in the classification.' }) readonly code!: string;
}

export class RuleQuestionDto extends NamedKeyDto {
  @ApiProperty({ type: String, nullable: true, example: 'B1', description: 'The module it is asked in.' })
  readonly module!: string | null;
  @ApiProperty({
    enum: Object.values(DISCLOSURE_KIND),
    nullable: true,
    description: 'What it is answered with; null for a value that is no disclosure.',
  })
  readonly kind!: DisclosureKind | null;
  @ApiProperty({ description: 'Answered once per row of a list the organization adds to.' }) readonly rows!: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'The member list its choices come from.' })
  readonly choices!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The member list it is broken down by.' })
  readonly breakdown!: string | null;
  @ApiProperty({ description: 'Answered from the economic classification, whose sections a threshold may name.' })
  readonly bySection!: boolean;
}

export class RuleMessageDto {
  @ApiProperty() readonly key!: string;
  @ApiProperty() readonly happened!: string;
  @ApiProperty() readonly consequence!: string;
  @ApiProperty() readonly action!: string;
  @ApiProperty({ type: [String], description: 'The values it quotes; a check that fills them all may name it.' })
  readonly quotes!: readonly string[];
  @ApiProperty({ enum: LOCALES, isArray: true, description: 'The languages it is written in.' })
  readonly locales!: readonly Locale[];
}

export class RulesVocabularyResponseDto {
  @ApiProperty({ type: [NamedKeyDto], description: 'The standard’s modules, in its order.' }) readonly modules: readonly NamedKeyDto[];
  @ApiProperty({ type: [RuleQuestionDto], description: 'The questions a rule may name, in the standard’s order.' })
  readonly questions: readonly RuleQuestionDto[];
  @ApiProperty({ type: [MemberListDto] }) readonly memberLists: readonly MemberListDto[];
  @ApiProperty({ type: [SectorSectionDto], description: 'The sections of the economic classification reports store.' })
  readonly sections: readonly SectorSectionDto[];
  @ApiProperty({ type: [NamedKeyDto], description: 'The energy sources the calculator names.' }) readonly sources: readonly NamedKeyDto[];
  @ApiProperty({ type: [NamedKeyDto], description: 'The units an amount may be entered in.' }) readonly units: readonly NamedKeyDto[];
  @ApiProperty({ type: [RuleMessageDto] }) readonly messages: readonly RuleMessageDto[];

  constructor(vocabulary: RulesVocabulary) {
    this.modules = vocabulary.modules;
    this.questions = vocabulary.questions;
    this.memberLists = vocabulary.memberLists;
    this.sections = vocabulary.sections;
    this.sources = vocabulary.sources;
    this.units = vocabulary.units;
    this.messages = vocabulary.messages;
  }
}
