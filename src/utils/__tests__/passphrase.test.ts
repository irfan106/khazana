import { passphraseStrength } from '../passphrase';

describe('passphraseStrength', () => {
  it('scores short as 0 and grows with length and variety', () => {
    expect(passphraseStrength('abc')).toBe(0);
    expect(passphraseStrength('abcdefgh')).toBe(1);
    expect(passphraseStrength('Mango-Rickshaw7')).toBe(3);
    expect(passphraseStrength('purple mango rickshaw monsoon')).toBeGreaterThanOrEqual(3);
    expect(passphraseStrength('Purple-Mango-Rickshaw-42!')).toBe(4);
  });

  it('penalises repeats and obvious starts', () => {
    expect(passphraseStrength('aaaaaaaaaaaa')).toBe(1);
    expect(passphraseStrength('password12345')).toBeLessThanOrEqual(2);
  });
});
