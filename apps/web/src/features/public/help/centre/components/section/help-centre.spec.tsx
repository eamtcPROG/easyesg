import { afterEach, describe, expect, it, vi } from 'vitest';
import * as content from '@/server/data/help-content';
import * as work from '@/server/data/help-work';
import { readPlatformStatus } from '@/server/data/platform-status';
import { readSupportChannel } from '@/server/data/support-channel';
import { HelpCentre } from './help-centre';

/**
 * S-32's reads start together (task 275.1): whether somebody is signed in is the route's to say with no request, and who
 * they are is awaited beside what the screen reads of its own, never before it. What the screen then draws is the
 * browser journeys' (`e2e/web/help.spec.ts`).
 */
vi.mock('server-only', () => ({}));
const unreachable = vi.hoisted(() => () => vi.fn(() => Promise.resolve({ status: 'unreachable' })));
vi.mock('@/server/data/help-content', () => ({
  readHelpTopics: unreachable(),
  readHelpArticles: unreachable(),
  readHelpDownloads: unreachable(),
  readMostReadArticles: unreachable(),
  readChosenSearches: unreachable(),
}));
vi.mock('@/server/data/help-work', () => ({ readReaderReports: unreachable(), readSavedArticles: unreachable() }));
vi.mock('@/server/data/platform-status', () => ({ readPlatformStatus: unreachable() }));
vi.mock('@/server/data/support-channel', () => ({ readSupportChannel: unreachable() }));

const EVERY_READER = [content.readHelpTopics, content.readHelpArticles, content.readHelpDownloads, readSupportChannel];
const MEMBERS = [
  content.readMostReadArticles,
  content.readChosenSearches,
  readPlatformStatus,
  work.readReaderReports,
  work.readSavedArticles,
];

afterEach(() => vi.clearAllMocks());

describe('HelpCentre (S-32; task 275.1)', () => {
  it('starts a member’s nine reads while their membership is still being read', async () => {
    void HelpCentre({ page: 'ro', searchParams: Promise.resolve({}), reader: new Promise(() => undefined) });
    await vi.waitFor(() => {
      for (const read of [...EVERY_READER, ...MEMBERS]) expect(read).toHaveBeenCalledOnce();
    });
  });

  it('asks a visitor’s page for the library and the channel alone', async () => {
    await HelpCentre({ page: 'ro', searchParams: Promise.resolve({}), reader: null });
    for (const read of EVERY_READER) expect(read).toHaveBeenCalledOnce();
    for (const read of MEMBERS) expect(read).not.toHaveBeenCalled();
  });
});
