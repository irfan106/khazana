import * as ScreenCapture from 'expo-screen-capture';
import { useEffect, useId } from 'react';

import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Blocks screenshots / recording while mounted, if the user setting allows.
 * Android: FLAG_SECURE — also blanks the recents preview (JS overlays are too late there).
 * iOS: blanks captures; the app-switcher snapshot is covered by <PrivacyShield />.
 */
export function useScreenProtection(active = true): void {
  const blockScreenshots = useSettingsStore((state) => state.blockScreenshots);
  const key = useId();
  const enabled = active && blockScreenshots;

  useEffect(() => {
    if (!enabled) return;
    void ScreenCapture.preventScreenCaptureAsync(key);
    return () => {
      void ScreenCapture.allowScreenCaptureAsync(key);
    };
  }, [enabled, key]);
}
