import { Injectable } from '@nestjs/common';
import type { PlatformStatusPublication, StoredPlatformStatus } from '../models/platform-status.model';
import {
  PublishPlatformStatus,
  type PublishPlatformStatusCommand,
} from '../use-cases/publish-platform-status.use-case';
import { ReadPlatformStatus } from '../use-cases/read-platform-status.use-case';
import { requestOperatorId } from './request-operator';

/**
 * A-24's application seam (task 233) — the status's reading and its publication. It resolves the one thing a route
 * cannot hand a use case: the acting operator, from the request, never the body.
 */
@Injectable()
export class PlatformStatusConsoleService {
  constructor(
    private readonly readStatus: ReadPlatformStatus,
    private readonly publishStatus: PublishPlatformStatus,
  ) {}

  read(): Promise<StoredPlatformStatus> {
    return this.readStatus.execute();
  }

  publish(input: Omit<PublishPlatformStatusCommand, 'operatorId'>): Promise<PlatformStatusPublication> {
    return this.publishStatus.execute({ ...input, operatorId: requestOperatorId() });
  }
}
