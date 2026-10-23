/**
 * Where a released card-stack drag lands. Speeds are in cards per second (finger px/s ÷
 * one card's drag distance), positive toward the back of the stack.
 *
 * Any ordinary flick moves exactly one card; past ONE_CARD_SPEED the extra speed
 * carries the stack on, EXTRA_CARDS_PER_SPEED cards for each card/s more — about three
 * cards for a brisk flick, ten or so for a hard one.
 */
export const ONE_CARD_SPEED = 6;
export const EXTRA_CARDS_PER_SPEED = 0.5;
/** Releases slower than this (cards/s) just settle on the nearest card. */
export const FLICK_SPEED = 2;
/** Momentum glide time grows with the distance, within these bounds (ms). */
const MOMENTUM_MS_MIN = 520;
const MOMENTUM_MS_PER_CARD = 70;
const MOMENTUM_MS_BASE = 360;
const MOMENTUM_MS_MAX = 1300;

export type FlickInput = {
  /** Where the stack is now (fractional card index). */
  at: number;
  /** The card that was in front when the drag started. */
  dragFrom: number;
  /** Release velocity in cards per second, positive toward the back. */
  velocity: number;
  maxIndex: number;
};

export type FlickResult =
  /** Glide through the cards and ease out onto `end`. */
  | { kind: 'coast'; end: number; duration: number }
  /** A plain step onto `index`. */
  | { kind: 'step'; index: number };

export function flickTarget({ at, dragFrom, velocity, maxIndex }: FlickInput): FlickResult {
  'worklet';
  const clamp = (index: number) => Math.min(maxIndex, Math.max(0, index));
  const speed = Math.abs(velocity);
  const direction = Math.sign(velocity);

  if (speed < FLICK_SPEED) return { kind: 'step', index: clamp(Math.round(at)) };

  // Whole cards this flick should travel from the card the drag started on.
  const travel =
    speed <= ONE_CARD_SPEED ? 1 : Math.round(1 + (speed - ONE_CARD_SPEED) * EXTRA_CARDS_PER_SPEED);

  if (travel > 1) {
    // Never glide back past where the finger already dragged the stack.
    const end = clamp(
      direction > 0
        ? Math.max(dragFrom + travel, Math.ceil(at))
        : Math.min(dragFrom - travel, Math.floor(at)),
    );
    const duration = Math.min(
      MOMENTUM_MS_MAX,
      Math.max(MOMENTUM_MS_MIN, Math.abs(end - at) * MOMENTUM_MS_PER_CARD + MOMENTUM_MS_BASE),
    );
    return { kind: 'coast', end, duration };
  }

  // An ordinary flick: one card in its direction, or as far as the finger dragged it
  // that way. Dragging the other way first doesn't add to the step.
  const dragged = Math.round(Math.max(0, (at - dragFrom) * direction));
  return { kind: 'step', index: clamp(dragFrom + direction * Math.max(1, dragged)) };
}
