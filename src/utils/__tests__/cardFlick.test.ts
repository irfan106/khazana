import { flickTarget, FLICK_SPEED, ONE_CARD_SPEED } from '../cardFlick';

const base = { dragFrom: 5, maxIndex: 20 };

describe('flickTarget', () => {
  it('settles on the nearest card for a slow release', () => {
    expect(flickTarget({ ...base, at: 5.4, velocity: 0.5 })).toEqual({ kind: 'step', index: 5 });
    expect(flickTarget({ ...base, at: 5.6, velocity: -1 })).toEqual({ kind: 'step', index: 6 });
  });

  it('moves exactly one card for a small flick', () => {
    expect(flickTarget({ ...base, at: 5.1, velocity: FLICK_SPEED })).toEqual({
      kind: 'step',
      index: 6,
    });
    expect(flickTarget({ ...base, at: 4.9, velocity: -3 })).toEqual({ kind: 'step', index: 4 });
  });

  it('moves one card for any flick up to ONE_CARD_SPEED', () => {
    for (const velocity of [2, 3, 4.5, ONE_CARD_SPEED]) {
      expect(flickTarget({ ...base, at: 5.3, velocity })).toEqual({ kind: 'step', index: 6 });
      expect(flickTarget({ ...base, at: 4.7, velocity: -velocity })).toEqual({
        kind: 'step',
        index: 4,
      });
    }
  });

  it('keeps cards the finger already dragged past', () => {
    expect(flickTarget({ ...base, at: 7.2, velocity: 3 })).toEqual({ kind: 'step', index: 7 });
  });

  it('ignores dragging the other way before the flick', () => {
    // Dragged two cards back, then flicked forward: one card forward, not two.
    expect(flickTarget({ ...base, at: 3, velocity: 3 })).toEqual({ kind: 'step', index: 6 });
  });

  it('travels further the harder the flick', () => {
    const ends = [8, 12, 20].map((velocity) => {
      const result = flickTarget({ ...base, at: 5.2, velocity });
      expect(result.kind).toBe('coast');
      return result.kind === 'coast' ? result.end : 0;
    });
    // 2, 4 and 8 cards on from the start card.
    expect(ends).toEqual([7, 9, 13]);
  });

  it('coasts backward too', () => {
    const result = flickTarget({ ...base, at: 4.8, velocity: -12 });
    expect(result).toMatchObject({ kind: 'coast', end: 1 });
  });

  it('never leaves the stack', () => {
    expect(flickTarget({ ...base, at: 5, velocity: 80 })).toMatchObject({ end: 20 });
    expect(flickTarget({ ...base, at: 5, velocity: -80 })).toMatchObject({ end: 0 });
    expect(flickTarget({ at: 0, dragFrom: 0, maxIndex: 3, velocity: -4 })).toEqual({
      kind: 'step',
      index: 0,
    });
  });

  it('glides longer for longer trips, within bounds', () => {
    const short = flickTarget({ ...base, at: 5, velocity: 10 });
    const long = flickTarget({ ...base, at: 5, velocity: 40 });
    if (short.kind !== 'coast' || long.kind !== 'coast') throw new Error('expected coasts');
    expect(short.duration).toBeGreaterThanOrEqual(520);
    expect(long.duration).toBeGreaterThan(short.duration);
    expect(long.duration).toBeLessThanOrEqual(1300);
  });
});
