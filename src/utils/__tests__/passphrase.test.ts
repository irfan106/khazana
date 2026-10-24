import { isStrongBackupPassphrase, passphraseStrength } from '../passphrase';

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

describe('backup passphrase policy', () => {
  it('keeps guessable passphrases weak, however long', () => {
    for (const weak of [
      'password',
      '12345678',
      'aaaaaaaa',
      'qwertyui',
      'Password@123',
      'P@ssw0rd2024!',
      'india2024!',
      'qwertyuiop1234',
      'abcdefghijklmnop',
      '9876543210',
      '20101995',
      '9876501234',
      'abababababab',
    ]) {
      expect([weak, passphraseStrength(weak)]).toEqual([weak, 1]);
      expect(isStrongBackupPassphrase(weak)).toBe(false);
    }
  });

  it('accepts random words and long mixed passphrases', () => {
    for (const strong of [
      'mango kettle orbit fern',
      'correct horse battery',
      'Mango-Rickshaw7',
      'Purple-Mango-Rickshaw-42!',
    ]) {
      expect([strong, isStrongBackupPassphrase(strong)]).toEqual([strong, true]);
    }
  });
});
