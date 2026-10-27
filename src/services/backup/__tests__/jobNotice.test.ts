/**
 * @jest-environment node
 */
import { backupJobNotice } from '@/services/backup/jobNotice';

const mockNative = { calls: [] as unknown[][] };
jest.mock('../../../../modules/progress-notification', () => ({
  showProgressNotification: (...args: unknown[]) => mockNative.calls.push(['show', ...args]),
  finishProgressNotification: (...args: unknown[]) => mockNative.calls.push(['finish', ...args]),
  cancelProgressNotification: () => mockNative.calls.push(['cancel']),
}));

beforeEach(() => {
  mockNative.calls = [];
});

describe('backup progress notification', () => {
  it('throttles updates but always shows the last one', () => {
    const notice = backupJobNotice('export');
    for (let done = 0; done <= 50; done++) notice.progress(done, 50);
    const shows = mockNative.calls.filter((call) => call[0] === 'show');
    expect(shows.length).toBeLessThan(5);
    expect(shows.at(-1)).toEqual(['show', 'Backing up Vaultlet', '50 of 50 files', 50, 50]);
  });

  it('only says how far it got and how it ended, never what is in the vault', () => {
    const notice = backupJobNotice('restore');
    notice.progress(3, 10);
    notice.finish(false, 'Nothing was changed.', true);
    expect(mockNative.calls).toEqual([
      ['show', 'Restoring your vault', '3 of 10 files', 3, 10],
      ['finish', "Restore didn't finish", 'Nothing was changed.', false],
    ]);
  });

  it('just clears the bar when the app is in front (a toast says it)', () => {
    const notice = backupJobNotice('export');
    notice.progress(1, 1);
    notice.finish(true, '2 cards, 1 document', false);
    expect(mockNative.calls.at(-1)).toEqual(['cancel']);
  });
});
