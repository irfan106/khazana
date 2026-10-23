import { type ReactNode, useEffect, useState } from 'react';

/**
 * False on the first render, true a couple of frames later — after the screen (or
 * sheet) has been drawn and its transition has started. Lets a screen show its frame
 * and a skeleton instantly and mount the heavy part right after, so a tap never
 * waits on a big render.
 */
export function useAfterFirstFrame(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);
  return ready;
}

/** Renders `fallback` (a skeleton) first, then `children` once the first frame is out. */
export function Deferred({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return useAfterFirstFrame() ? children : fallback;
}
