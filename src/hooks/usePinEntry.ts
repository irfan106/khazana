import { useCallback, useState } from 'react';

/**
 * Collects PIN digits. Once `length` digits are in, fires `onComplete` and resets,
 * so every attempt starts from an empty row. Kept in component state only.
 */
export function usePinEntry(length: number, onComplete: (pin: string) => void) {
  const [pin, setPin] = useState('');

  const append = useCallback(
    (digit: string) => {
      setPin((current) => {
        if (current.length >= length) return current;
        const next = current + digit;
        if (next.length === length) {
          // Let the last dot render filled before the (async) check + reset.
          setTimeout(() => {
            onComplete(next);
            setPin('');
          }, 90);
        }
        return next;
      });
    },
    [length, onComplete],
  );

  const remove = useCallback(() => setPin((current) => current.slice(0, -1)), []);
  const clear = useCallback(() => setPin(''), []);

  return { pin, append, remove, clear };
}
