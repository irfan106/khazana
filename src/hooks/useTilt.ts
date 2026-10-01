import {
  SensorType,
  type SharedValue,
  useAnimatedSensor,
  useDerivedValue,
  useReducedMotion,
} from 'react-native-reanimated';

export interface Tilt {
  /** −1…1 left/right lean. */
  x: SharedValue<number>;
  /** −1…1 forward/back lean, centred on a comfortable holding angle. */
  y: SharedValue<number>;
}

const clamp = (value: number) => {
  'worklet';
  return Math.max(-1, Math.min(1, value));
};

/**
 * Normalised device lean for parallax / shine effects. Runs on the UI thread.
 * Returns zeros under reduced motion. Pass `active=false` for off-screen cards.
 */
export function useTilt(active = true): Tilt {
  const reducedMotion = useReducedMotion();
  const enabled = active && !reducedMotion;
  const rotation = useAnimatedSensor(SensorType.ROTATION, { interval: enabled ? 16 : 1000 });

  const x = useDerivedValue(() => (enabled ? clamp(rotation.sensor.get().roll * 1.6) : 0));
  // Phones are usually held ~35° back; treat that as neutral.
  const y = useDerivedValue(() => (enabled ? clamp((rotation.sensor.get().pitch - 0.6) * 1.6) : 0));

  return { x, y };
}
