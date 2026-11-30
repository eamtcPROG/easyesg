import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import type { Response } from 'express';
import { ResultObjectDto } from '../dto/result-object.dto';
import { ResultListDto } from '../dto/result-list.dto';
import { MessageDto, MessageType } from '../dto/message.dto';
import { translate } from '../messages/catalogue';
import { requestContext, requestLocale } from '@api/infrastructure/persistence/request-context';

/** Returned by a handler that must produce a real 204, not an envelope around null. */
export const NO_CONTENT_RESPONSE = Symbol('NO_CONTENT_RESPONSE');

/** Shape a handler returns when it has already paginated. */
export interface PagedResult<T> {
  objects: T[];
  total: number;
  totalpages: number;
}

function isPaged<T>(v: unknown): v is PagedResult<T> {
  return (
    typeof v === 'object' && v !== null &&
    Array.isArray((v as PagedResult<T>).objects) &&
    typeof (v as PagedResult<T>).total === 'number'
  );
}

/**
 * Wraps successful responses in the envelope. Controllers return plain data and
 * never construct the wrapper themselves.
 *
 * Errors do NOT pass through here — they are thrown, and ProblemDetailsFilter emits
 * RFC 9457 problem+json (architecture.md §6.8). So there is no `error` branch below,
 * and that is not an omission.
 *
 * Four bypasses, each earned rather than defensive:
 *  - NO_CONTENT_RESPONSE / an explicit 204, so DELETE can mean DELETE
 *  - StreamableFile and Buffer, because FR-53 requires an export to be re-downloaded
 *    byte-for-byte as distributed; an envelope would corrupt it
 *  - anything already wrapped, so the interceptor is idempotent
 */
@Injectable()
export class GlobalResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((data: unknown) => {
        const status = res.statusCode;

        if (data === NO_CONTENT_RESPONSE) {
          res.status(204);
          return undefined;
        }
        if (status === 204 || data === undefined) return undefined;
        if (data instanceof StreamableFile || Buffer.isBuffer(data)) return data;

        const messages = entitlementWarnings();
        if (data instanceof ResultObjectDto || data instanceof ResultListDto) {
          data.messages.push(...messages);
          return data;
        }

        if (isPaged(data)) {
          return new ResultListDto({
            objects: data.objects,
            total: data.total,
            totalpages: data.totalpages,
            htmlcode: status,
            messages,
          });
        }
        if (Array.isArray(data)) {
          // An unpaginated array is a complete set: one page containing all of it.
          return new ResultListDto({ objects: data, total: data.length, totalpages: 1, htmlcode: status, messages });
        }
        return new ResultObjectDto(data ?? null, status, messages);
      }),
    );
  }
}

/**
 * §6.8's `WARNING` messages for the `allow_with_warning` decisions `EntitlementGuard` recorded on this request (task
 * 54.2): the caller got what it asked for, and is told it is near a limit (FR-101 behaviour 3). The key is the
 * decision's `reasonKey`, worded in the request's language with the decision's `limit` and `used`; one the catalogue
 * does not word keeps its key and no text.
 */
function entitlementWarnings(): MessageDto[] {
  const warnings = requestContext()?.entitlementWarnings ?? [];
  const locale = requestLocale();
  return warnings.map(
    ({ key, params }) => new MessageDto(key, translate(locale, key, { ...params }), MessageType.WARNING),
  );
}
