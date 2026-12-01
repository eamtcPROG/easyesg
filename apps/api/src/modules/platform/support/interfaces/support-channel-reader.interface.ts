import type { SupportChannel } from '../domain/support-channel';

export const SUPPORT_CHANNEL_READER = Symbol('SUPPORT_CHANNEL_READER');

/**
 * The mailbox a request is delivered to — the channel's address and nothing else, since recording a request and
 * mailing it read no hours (task 228 kept the port this narrow while the channel grew its promise).
 */
export type SupportMailbox = Pick<SupportChannel, 'address'>;

/** The support address in force, or `null` where none is readable — which refuses a request (row (5)). */
export interface SupportChannelReader {
  inForce(): SupportMailbox | null;
}
