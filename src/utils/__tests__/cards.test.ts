import {
  cvvLengthFor,
  detectNetwork,
  formatCardNumber,
  isValidLengthFor,
  maskCardNumber,
} from '@/utils/cardNetwork';
import { formatExpiryInput, isExpired, monthsUntilExpiry, parseExpiry } from '@/utils/expiry';
import { isValidLuhn } from '@/utils/luhn';
import {
  formatMoney,
  formatMoneyCompact,
  formatMoneyInput,
  minorToInput,
  parseMoneyInput,
} from '@/utils/money';

describe('luhn', () => {
  it.each([
    '4111111111111111',
    '5555555555554444',
    '378282246310005',
    '6011111111111117',
    '6011000990139424',
  ])('accepts %s', (pan) => expect(isValidLuhn(pan)).toBe(true));

  it.each(['4111111111111112', '1234', 'abcd1234abcd1234', ''])('rejects %s', (pan) =>
    expect(isValidLuhn(pan)).toBe(false),
  );
});

describe('detectNetwork', () => {
  it.each([
    ['4111 1111', 'visa'],
    ['4', 'visa'],
    ['5555', 'mastercard'],
    ['2223', 'mastercard'],
    ['3782', 'amex'],
    ['34', 'amex'],
    ['6521', 'rupay'],
    ['6083', 'rupay'],
    ['5085', 'rupay'],
    ['8172', 'rupay'],
    ['6011', 'discover'],
    ['6445', 'discover'],
    ['3589', 'jcb'],
    ['3530', 'rupay'], // RuPay–JCB co-branded range
    ['3056', 'diners'],
    ['5018', 'maestro'],
    ['9999', 'other'],
    ['', 'other'],
    ['5', 'other'],
  ] as const)('%s → %s', (input, network) => expect(detectNetwork(input)).toBe(network));
});

describe('formatCardNumber', () => {
  it('groups 4-4-4-4 by default', () => {
    expect(formatCardNumber('4111111111111111')).toBe('4111 1111 1111 1111');
    expect(formatCardNumber('41111')).toBe('4111 1');
  });

  it('groups Amex 4-6-5 and caps length', () => {
    expect(formatCardNumber('378282246310005999')).toBe('3782 822463 10005');
  });

  it('strips non-digits', () => {
    expect(formatCardNumber('4111-1111 x 1111')).toBe('4111 1111 1111');
  });
});

describe('masking + lengths', () => {
  it('masks with network grouping', () => {
    expect(maskCardNumber('4125', 'visa')).toBe('•••• •••• •••• 4125');
    expect(maskCardNumber('0005', 'amex')).toBe('•••• •••••• •0005');
  });

  it('knows valid lengths and CVV sizes', () => {
    expect(isValidLengthFor('visa', '4111111111111111')).toBe(true);
    expect(isValidLengthFor('amex', '4111111111111111')).toBe(false);
    expect(cvvLengthFor('amex')).toBe(4);
    expect(cvvLengthFor('visa')).toBe(3);
  });
});

describe('expiry', () => {
  it('formats while typing', () => {
    expect(formatExpiryInput('1')).toBe('1');
    expect(formatExpiryInput('4')).toBe('04');
    expect(formatExpiryInput('12')).toBe('12');
    expect(formatExpiryInput('123')).toBe('12/3');
    expect(formatExpiryInput('1232')).toBe('12/32');
    expect(formatExpiryInput('12/3')).toBe('12/3');
  });

  it('parses and validates', () => {
    expect(parseExpiry('09/32')).toEqual({ month: 9, year: 2032 });
    expect(parseExpiry('9/2032')).toEqual({ month: 9, year: 2032 });
    expect(parseExpiry('13/30')).toBeNull();
    expect(parseExpiry('00/30')).toBeNull();
    expect(parseExpiry('garbage')).toBeNull();
  });

  it('treats the expiry month as still valid', () => {
    const now = new Date(2026, 9, 15); // Oct 2026
    expect(isExpired({ month: 10, year: 2026 }, now)).toBe(false);
    expect(isExpired({ month: 9, year: 2026 }, now)).toBe(true);
    expect(monthsUntilExpiry({ month: 1, year: 2027 }, now)).toBe(3);
  });
});

describe('money', () => {
  it('formats Indian grouping and drops whole decimals', () => {
    expect(formatMoney(123456789)).toBe('₹12,34,567.89');
    expect(formatMoney(1000000)).toBe('₹10,000');
  });

  it('formats compactly', () => {
    expect(formatMoneyCompact(5_00_000_00)).toBe('₹5L');
    expect(formatMoneyCompact(1_25_00_000_00)).toBe('₹1.3Cr');
    expect(formatMoneyCompact(45_000_00)).toBe('₹45K');
    expect(formatMoneyCompact(999_00)).toBe('₹999');
  });

  it('parses and formats input', () => {
    expect(parseMoneyInput('1,23,456.7')).toBe(12345670);
    expect(parseMoneyInput('')).toBeNull();
    expect(formatMoneyInput('1234567')).toBe('12,34,567');
    expect(formatMoneyInput('00100.555')).toBe('100.55');
    expect(minorToInput(12345670)).toBe('1,23,456.70');
    expect(minorToInput(1000000)).toBe('10,000');
    expect(minorToInput(null)).toBe('');
  });
});
