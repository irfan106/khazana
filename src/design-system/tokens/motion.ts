import { Easing, type WithSpringConfig } from 'react-native-reanimated';

/** Spring presets. Card stack values were tuned in the approved prototype. */
export const spring = {
  /** Buttons, toggles, chips. */
  snappy: { damping: 20, stiffness: 320, mass: 1 },
  /** Sheets, screen elements. */
  gentle: { damping: 24, stiffness: 180, mass: 1 },
  /** Card stack scroll. */
  stack: { damping: 21, stiffness: 190, mass: 1 },
  /** Success / celebratory moments. */
  bouncy: { damping: 12, stiffness: 220, mass: 1 },
} as const satisfies Record<string, WithSpringConfig>;

export const duration = {
  fast: 150,
  base: 250,
  slow: 400,
} as const;

export const easing = {
  standard: Easing.bezier(0.2, 0.8, 0.2, 1),
  exit: Easing.bezier(0.4, 0, 1, 1),
} as const;

/** Scale applied to pressables while held. */
export const PRESS_SCALE = 0.97;
