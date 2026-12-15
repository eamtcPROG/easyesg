import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { HELP_VOTE_ANSWER, HELP_VOTES_SHOWN_FROM, type HelpVoteAnswer } from '../constants/help-vote.constants';
import type { ShownVotes } from '../domain/help-vote';

/** S-33's *Did this answer your question?* — the reader's answer (task 231). */
export class VoteHelpArticleDto {
  @ApiProperty({ enum: Object.values(HELP_VOTE_ANSWER), description: 'Whether the article answered the reader’s question.' })
  @IsIn(Object.values(HELP_VOTE_ANSWER))
  answer!: HelpVoteAnswer;
}

/**
 * An article's votes this month, as a reader may see them (task 231; §12.5.6's task-231 row (3)) — **both `null` until
 * the month holds the bound's number of votes**, so a count beneath it has no address.
 */
export class HelpArticleVotesResponseDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: `How many said it answered their question this calendar month in Chișinău; \`null\` until the month has ${HELP_VOTES_SHOWN_FROM} votes.`,
  })
  readonly yes: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `How many voted this calendar month in Chișinău, yes and no; \`null\` until there are ${HELP_VOTES_SHOWN_FROM}.`,
  })
  readonly votes: number | null;

  constructor(shown: ShownVotes) {
    this.yes = shown.yes;
    this.votes = shown.votes;
  }
}
