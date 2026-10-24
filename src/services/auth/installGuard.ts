import { preferencesStorage } from '../storage/preferences';
import { deleteAllSecureKeys } from './secureKeys';

const INSTALL_MARKER = 'install.marker';

/**
 * iOS keeps Keychain items after an app is uninstalled; the app sandbox (MMKV, the
 * database) does not. A missing marker *and* no database therefore means a fresh
 * install — drop any stale keys so a reinstall starts clean instead of pointing at a
 * database that no longer exists. If the database is still there, only the marker was
 * lost (preferences reset or damaged): the keys are what opens it, so they stay.
 */
export async function ensureFreshInstallState(databaseExists: () => boolean): Promise<void> {
  if (preferencesStorage.getBoolean(INSTALL_MARKER)) return;
  if (!databaseExists()) await deleteAllSecureKeys();
  preferencesStorage.set(INSTALL_MARKER, true);
}
