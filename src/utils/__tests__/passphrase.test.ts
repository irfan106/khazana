import { isStrongBackupPassphrase, passphraseStrength, vaultNames } from '../passphrase';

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

describe('one word with every character class', () => {
  it('is Good at 12+ characters with upper, lower, digit and symbol', () => {
    for (const strong of ['Tiger#Mango7', 'Chai&Samosa9', 'Kettle!Orbit2']) {
      expect([strong, isStrongBackupPassphrase(strong)]).toEqual([strong, true]);
    }
  });

  it('is not enough when shorter or missing a class', () => {
    for (const weak of [
      'Tiger#Mang7',
      'tiger#mango7',
      'TIGER#MANGO7',
      'Tiger#Mangos',
      'TigerXMango7',
    ]) {
      expect([weak, isStrongBackupPassphrase(weak)]).toEqual([weak, false]);
    }
  });

  it('still rejects common passwords and runs dressed up with every class', () => {
    for (const weak of ['Password@1234', 'P@ssw0rd2024!', 'Qwerty@123456', 'Abcd@12345678']) {
      expect([weak, isStrongBackupPassphrase(weak)]).toEqual([weak, false]);
    }
  });
});

describe("RR-03: repeats, famous phrases and the owner's names", () => {
  it('repeating a word or a block adds nothing', () => {
    for (const weak of [
      'password password password password',
      'vaultlet vaultlet vaultlet',
      'mango mango mango mango mango',
      'irfan1990irfan1990',
      'Kettle-Kettle-Kettle-Kettle',
    ]) {
      expect([weak, isStrongBackupPassphrase(weak)]).toEqual([weak, false]);
    }
  });

  it('famous passphrases are weak however they are written', () => {
    for (const weak of [
      'correct horse battery staple',
      'Correct-Horse-Battery-Staple',
      'the quick brown fox jumps over the lazy dog',
    ]) {
      expect([weak, passphraseStrength(weak)]).toEqual([weak, 1]);
    }
  });

  it("is weak when built from the owner's names, fine otherwise", () => {
    const names = vaultNames(
      [{ name: 'Me' }, { name: 'Priya S Nair' }],
      [{ holderName: 'MOHAMMED IRFAN' }],
      [{ holderName: null }],
    );
    expect(names).toEqual(['Me', 'Priya S Nair', 'MOHAMMED IRFAN']);
    for (const weak of ['Mohammed@Irfan', 'Irfan.Priya.2024', 'priya nair mohammed']) {
      expect([weak, isStrongBackupPassphrase(weak, 8, names)]).toEqual([weak, false]);
    }
    // Same passphrase, someone else's vault: still acceptable.
    expect(isStrongBackupPassphrase('Mohammed@Irfan')).toBe(true);
    // A name inside an otherwise strong passphrase is fine.
    expect(isStrongBackupPassphrase('priya mango kettle orbit fern', 8, names)).toBe(true);
  });

  it('distinct random words stay strong', () => {
    for (const strong of ['mango kettle orbit fern', 'Purple-Mango-Rickshaw-42!']) {
      expect([strong, isStrongBackupPassphrase(strong)]).toEqual([strong, true]);
    }
  });
});
