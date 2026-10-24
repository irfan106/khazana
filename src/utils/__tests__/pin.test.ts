import { isTrivialPin, triesBeforeWipe } from '../pin';

describe('isTrivialPin', () => {
  it('flags repeated digits, straight runs and repeated blocks', () => {
    for (const pin of [
      '000000',
      '111111',
      '123456',
      '234567',
      '654321',
      '987654',
      '012345',
      '890123',
      '121212',
      '123123',
      '909090',
      '112233',
      '147258',
      '696969',
    ]) {
      expect([pin, isTrivialPin(pin)]).toEqual([pin, true]);
    }
  });

  it('accepts ordinary PINs', () => {
    for (const pin of ['482915', '730194', '205718', '638402', '119275']) {
      expect([pin, isTrivialPin(pin)]).toEqual([pin, false]);
    }
  });
});

describe('triesBeforeWipe', () => {
  it('is null while the wipe setting is off', () => {
    expect(triesBeforeWipe(9, false, 10)).toBeNull();
  });

  it('counts down to zero and stays there', () => {
    expect(triesBeforeWipe(0, true, 10)).toBe(10);
    expect(triesBeforeWipe(7, true, 10)).toBe(3);
    expect(triesBeforeWipe(10, true, 10)).toBe(0);
    expect(triesBeforeWipe(12, true, 10)).toBe(0);
  });
});
