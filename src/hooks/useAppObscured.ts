import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * True while the app isn't in the foreground (iOS app switcher → 'inactive',
 * Android recents → 'background'). Used to cover content before the OS snapshots it.
 */
export function useAppObscured(): boolean {
  const [obscured, setObscured] = useState(AppState.currentState !== 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      setObscured(next !== 'active');
    });
    return () => subscription.remove();
  }, []);

  return obscured;
}
