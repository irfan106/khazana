export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  card: 24,
  sheet: 32,
  pill: 999,
} as const;

export type RadiusToken = keyof typeof radius;
