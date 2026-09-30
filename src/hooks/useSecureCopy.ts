import { Copy } from 'lucide-react-native';
import { useCallback } from 'react';

import { useToast } from '@/design-system';
import { copySensitive } from '@/services/clipboard/secureCopy';
import { useSettingsStore } from '@/stores/settingsStore';

/** Copy a sensitive value with auto-clear + a countdown toast. */
export function useSecureCopy() {
  const toast = useToast();
  const clearAfterSeconds = useSettingsStore((state) => state.clipboardClearSeconds);

  return useCallback(
    async (value: string, label: string) => {
      await copySensitive(value, clearAfterSeconds);
      toast.show({
        message: `${label} copied · clears soon`,
        tone: 'success',
        icon: Copy,
        countdown: true,
        duration: clearAfterSeconds * 1000,
      });
    },
    [clearAfterSeconds, toast],
  );
}
