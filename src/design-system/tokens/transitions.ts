import { Easing, withDelay, withTiming } from 'react-native-reanimated';

/**
 * Entrance / exit presets for Reanimated layout animations.
 * Smooth ease-out timing, no spring overshoot — content settles, it doesn't bounce.
 * Use everywhere instead of `.springify()` builders so screens feel consistent.
 */
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);

const ENTER_DURATION = 420;
const EXIT_DURATION = 200;

/** Fade in while rising a few px. `index` staggers siblings. */
export function riseIn(index = 0, { distance = 10, stagger = 50, delay = 0 } = {}) {
  const start = delay + index * stagger;
  return () => {
    'worklet';
    const timing = { duration: ENTER_DURATION, easing: EASE_OUT };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: distance }] },
      animations: {
        opacity: withDelay(start, withTiming(1, timing)),
        transform: [{ translateY: withDelay(start, withTiming(0, timing)) }],
      },
    };
  };
}

/** Fade in while dropping from above (toasts, banners). */
export function dropIn(distance = 14) {
  return () => {
    'worklet';
    const timing = { duration: 320, easing: EASE_OUT };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: -distance }] },
      animations: {
        opacity: withTiming(1, timing),
        transform: [{ translateY: withTiming(0, timing) }],
      },
    };
  };
}

/** Plain fade in. */
export function fadeIn(index = 0, { stagger = 50, delay = 0, duration = 260 } = {}) {
  const start = delay + index * stagger;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0 },
      animations: { opacity: withDelay(start, withTiming(1, { duration, easing: EASE_OUT })) },
    };
  };
}

/** Fade out, optionally drifting up (toasts) or down (sheets). */
export function fadeOut({ drift = 0, duration = EXIT_DURATION } = {}) {
  return () => {
    'worklet';
    const timing = { duration, easing: EASE_IN };
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
      animations: {
        opacity: withTiming(0, timing),
        transform: [{ translateY: withTiming(drift, timing) }],
      },
    };
  };
}
