import { invariant } from '@/utils/invariant';

describe('invariant', () => {
  it('passes on truthy values', () => {
    expect(() => invariant(1, 'never')).not.toThrow();
  });

  it('throws with the given message on falsy values', () => {
    expect(() => invariant(null, 'value missing')).toThrow('Invariant failed: value missing');
  });
});
