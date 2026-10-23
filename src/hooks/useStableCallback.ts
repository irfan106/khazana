import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A callback whose identity never changes but always runs the latest `fn` — for
 * passing handlers to memoised children without redrawing them on every render.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R) {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}
