import { preferencesStorage } from '../storage/preferences';
import { deleteAllSecureKeys } from './secureKeys';

const INSTALL_MARKER = 'install.marker';

/**
 * iOS keeps Keychain items after an app is uninstalled; MMKV (app sandbox) does not.
 * A missing marker therefore means a fresh install — drop any stale keys so a
 * reinstall starts clean instead of pointing at a database that no longer exists.
 */
export async function ensureFreshInstallState(): Promise<void> {
  if (preferencesStorage.getBoolean(INSTALL_MARKER)) return;
  await deleteAllSecureKeys();
  preferencesStorage.set(INSTALL_MARKER, true);
}
