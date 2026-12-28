import { Body, Controller, Delete, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '@api/app/decorators/public.decorator';
import {
  ApiObjectResponse,
  ApiObjectUnionResponse,
} from '@api/app/decorators/api-envelope.decorator';
import { CompleteFactorRequestDto } from '../dto/complete-factor.request.dto';
import { RefreshSessionRequestDto } from '../dto/refresh-session.request.dto';
import {
  FactorChallengeResponseDto,
  FactorSessionResponseDto,
  RenewedElsewhereResponseDto,
  SessionResponseDto,
} from '../dto/session.response.dto';
import { REFRESH_ANSWER, SIGN_IN_OUTCOME } from '../models/session.model';
import { SignInFromRegistrationRequestDto } from '../dto/sign-in-from-registration.request.dto';
import { SignInRequestDto } from '../dto/sign-in.request.dto';
import { SignOutRequestDto } from '../dto/sign-out.request.dto';
import { SessionService } from '../services/session.service';

/**
 * `/api/v1/auth/session` — sign-in, refresh, sign-out (FR-4, FR-5; UC-04, UC-06; AD-12).
 *
 * The session is the resource: `POST` creates one, `POST /refresh` rotates it, `DELETE` ends it.
 * One surface for both front ends (DR-11, AD-9) — the web proxy and the admin token handler are
 * ordinary callers of these routes, and task 23's `POST /auth/admin/session` (OQ-17) is a
 * sibling route here, not a second mechanism.
 *
 * `AuthController`'s three pattern notes hold; what is specific to this controller:
 *
 *  - **No entitlement gate, recorded rather than omitted**: sign-in precedes any organization
 *    being active, refresh and sign-out act on the session itself, and all three are what the
 *    edge and application throttles (§12.5.6) exist to protect instead.
 *  - **All three routes stay public when `AuthGuard` arrives** (task 28) — they are how a
 *    bearer token comes to exist, and sign-out deliberately authenticates by refresh token so it
 *    works after the access token has expired (UC-07's state).
 *
 * Every route here is `@Public()`: two of them mint the token everything else presents, and
 * sign-out authenticates by refresh token on purpose (AD-12), so it still works in UC-07's state
 * with the access token already expired — which is exactly when someone wants it.
 */
@ApiTags('identity')
@Controller('auth')
@Public()
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Post('session')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Sign in with an email address and a password',
    description:
      'Verifies the credential and issues a session: a short-lived access token and a ' +
      'single-use refresh token. Failures are uniform for unknown addresses and wrong ' +
      'passwords alike, rate-limited per address, and locked out after repeated failure.',
  })
  @ApiObjectUnionResponse(
    {
      [SIGN_IN_OUTCOME.SIGNED_IN]: SessionResponseDto,
      [SIGN_IN_OUTCOME.CHALLENGED]: FactorChallengeResponseDto,
    },
    {
      status: 201,
      discriminator: 'kind',
      description:
        'Two shapes, discriminated by `kind`. `signed_in` carries the session — the answer for ' +
        'an account with no second factor, which is most of them (NFR-95 is opt-in). ' +
        '`challenged` means the credential was correct and the account has a second factor, so a ' +
        'challenge is returned instead of a session (UC-194); complete it at ' +
        '`POST /auth/session/factor`. Branch on `kind`, never on the presence of a field.',
    },
  )
  @ApiResponse({
    status: 401,
    description:
      'The email address or the password is not right. Deliberately one answer for both, and ' +
      'for a wrong password on an unverified account.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 403,
    description:
      'The credential is valid but cannot sign in: the address is not verified yet ' +
      '(problem type email-unverified), or the account is locked after repeated failures ' +
      '(problem type account-locked, released by password reset).',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 429,
    description: 'Too many attempts for this address in the window. Identical either way.',
    content: { 'application/problem+json': {} },
  })
  async signIn(
    @Body() body: SignInRequestDto,
  ): Promise<SessionResponseDto | FactorChallengeResponseDto> {
    const outcome = await this.sessionService.signIn(body);
    return outcome.kind === SIGN_IN_OUTCOME.CHALLENGED
      ? new FactorChallengeResponseDto(outcome)
      : new SessionResponseDto(outcome.session);
  }

  @Post('session/factor')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Complete a sign-in that requires a second factor',
    description:
      'The second step for an account with a second factor enrolled (UC-194, UC-195). Present ' +
      'the challenge from the first step together with a current code from the authenticator — ' +
      'or one of the account’s recovery codes, in the same field, since the two formats cannot ' +
      'be confused. The challenge lives five minutes and is deliberately **not** single-use: a ' +
      'mistyped code leaves the caller on this step to retype, rather than back at the password.',
  })
  @ApiObjectResponse(FactorSessionResponseDto, {
    status: 201,
    description: 'The factor was answered and the session issued, with which kind of code answered it.',
  })
  @ApiResponse({
    status: 403,
    description:
      'The code is not right, or the challenge has expired or was not issued by this API ' +
      '(problem type factor-invalid). Deliberately one answer for all three: the distinctions ' +
      'describe our verification to whoever is probing it and none changes what to do next. ' +
      'Also the account being locked after repeated failures (problem type account-locked) — ' +
      'distinct because reaching it takes ten consecutive failures against a real credential, ' +
      'so it discloses nothing to anyone who has not already done that, and the way out is the ' +
      'reset link rather than another code.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 429,
    description: 'Too many attempts for this account in the window.',
    content: { 'application/problem+json': {} },
  })
  async completeFactor(@Body() body: CompleteFactorRequestDto): Promise<FactorSessionResponseDto> {
    return new FactorSessionResponseDto(await this.sessionService.completeFactor(body));
  }

  @Post('session/registration')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Sign in the client that registered, once the address is confirmed',
    description:
      'Exchanges the single-use grant the registration answered with for a session, so the password just chosen is ' +
      'not asked for again. While the address is unconfirmed the grant is refused and not spent, so a client may ' +
      'present it again. The session is one not kept signed in: it takes the shorter lifetime.',
  })
  @ApiObjectResponse(SessionResponseDto, {
    status: 201,
    description: 'The address is confirmed and the session issued. The grant is spent.',
  })
  @ApiResponse({
    status: 400,
    description: 'The grant is malformed.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 403,
    description:
      'The address is not confirmed yet (problem type email-unverified) — nothing was spent, and the grant may be ' +
      'presented again. Or the grant signs nobody in (problem type registration-grant-stale): unknown, already used, ' +
      'past its 24 hours, or its account expired, locked, protected by a second factor, or given another password ' +
      'since. Sign in with the password.',
    content: { 'application/problem+json': {} },
  })
  async signInFromRegistration(@Body() body: SignInFromRegistrationRequestDto): Promise<SessionResponseDto> {
    return new SessionResponseDto(await this.sessionService.signInFromRegistration(body));
  }

  @Post('session/refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Exchange a refresh token for a fresh token pair',
    description:
      'Rotates the session: the presented refresh token is consumed and a successor pair ' +
      'issued. A token another request spent within the last 30 seconds is answered with an ' +
      'access token alone; one spent longer ago is refused and ends the session. The session ' +
      'stays bounded by its idle and absolute lifetimes.',
  })
  @ApiObjectUnionResponse(
    {
      [REFRESH_ANSWER.SIGNED_IN]: SessionResponseDto,
      [REFRESH_ANSWER.RENEWED_ELSEWHERE]: RenewedElsewhereResponseDto,
    },
    {
      status: 200,
      discriminator: 'kind',
      description:
        'Two shapes, discriminated by `kind`. `signed_in` is the rotated session, its successor ' +
        'pair replacing the one presented. `renewed_elsewhere` means another request renewed the ' +
        'session with the same token a moment ago: it carries an access token for this request ' +
        'and no refresh token, so keep what the other renewal answered and nothing from this one.',
    },
  )
  @ApiResponse({
    status: 401,
    description:
      'The token is not usable (problem type authentication-required), or the session has ' +
      'reached a lifetime bound (problem type session-expired) — the latter is the signal to ' +
      're-authenticate in place with work preserved.',
    content: { 'application/problem+json': {} },
  })
  async refresh(
    @Body() body: RefreshSessionRequestDto,
  ): Promise<SessionResponseDto | RenewedElsewhereResponseDto> {
    const answer = await this.sessionService.refresh(body);
    return answer.kind === REFRESH_ANSWER.RENEWED_ELSEWHERE
      ? new RenewedElsewhereResponseDto(answer.access)
      : new SessionResponseDto(answer.session);
  }

  @Delete('session')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Sign out',
    description:
      'Terminates the session server-side: the refresh token is dead from here on, whatever ' +
      'copies of it exist. Idempotent, and identical for tokens that were never real — signing ' +
      'out is not an endpoint that confirms anything. Signing out of the platform does not end ' +
      'any session at a social identity provider.',
  })
  @ApiResponse({ status: 204, description: 'The session is terminated, or already was.' })
  async signOut(@Body() body: SignOutRequestDto): Promise<void> {
    await this.sessionService.signOut(body);
  }
}
