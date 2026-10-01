import {
  daysUntil,
  expiryStatus,
  formatDateInput,
  parseDisplayDate,
  toDisplayDate,
} from '../dates';
import {
  formatAadhaar,
  isValidAadhaar,
  isValidDrivingLicence,
  isValidPan,
  isValidPassport,
  isValidVehicleRegistration,
  isValidVoterId,
  maskIdNumber,
  normaliseIdNumber,
} from '../documentNumbers';
import { isValidVerhoeff, verhoeffCheckDigit } from '../verhoeff';

const withCheck = (digits: string) => `${digits}${verhoeffCheckDigit(digits)}`;

describe('verhoeff', () => {
  it('matches the published reference vector', () => {
    expect(verhoeffCheckDigit('236')).toBe(3);
    expect(isValidVerhoeff('2363')).toBe(true);
  });

  it('catches single-digit errors and adjacent swaps', () => {
    const valid = withCheck('23412341234');
    expect(isValidVerhoeff(valid)).toBe(true);
    for (let i = 0; i < valid.length; i++) {
      const digit = (Number(valid[i]) + 1) % 10;
      expect(isValidVerhoeff(valid.slice(0, i) + digit + valid.slice(i + 1))).toBe(false);
    }
    const swapped = valid.charAt(1) + valid.charAt(0) + valid.slice(2);
    if (swapped !== valid) expect(isValidVerhoeff(swapped)).toBe(false);
  });

  it('rejects non-digits', () => {
    expect(isValidVerhoeff('12a4')).toBe(false);
    expect(() => verhoeffCheckDigit('')).toThrow();
  });
});

describe('ID numbers', () => {
  it('validates Aadhaar with spaces, rejects leading 0/1 and bad checks', () => {
    const aadhaar = withCheck('23412341234');
    expect(isValidAadhaar(formatAadhaar(aadhaar))).toBe(true);
    expect(isValidAadhaar(withCheck('13412341234'))).toBe(false);
    expect(isValidAadhaar(aadhaar.slice(0, 11) + ((Number(aadhaar[11]) + 1) % 10))).toBe(false);
    expect(isValidAadhaar('1234')).toBe(false);
  });

  it('formats Aadhaar in groups of four', () => {
    expect(formatAadhaar('23412341234')).toBe('2341 2341 234');
    expect(formatAadhaar('2341 2341 2346 999')).toBe('2341 2341 2346');
  });

  it('validates PAN including the holder-type letter', () => {
    expect(isValidPan('abcpe1234f')).toBe(true);
    expect(isValidPan('ABCXE1234F')).toBe(false);
    expect(isValidPan('ABCPE12345')).toBe(false);
  });

  it('validates passport, voter ID, licence and vehicle plates', () => {
    expect(isValidPassport('K1234567')).toBe(true);
    expect(isValidPassport('K0234567')).toBe(false);
    expect(isValidVoterId('ABC1234567')).toBe(true);
    expect(isValidVoterId('AB12345678')).toBe(false);
    expect(isValidDrivingLicence('MH14 20110012345')).toBe(true);
    expect(isValidDrivingLicence('MH-14-2011-0012345')).toBe(true);
    expect(isValidDrivingLicence('1414 20110012345')).toBe(false);
    expect(isValidVehicleRegistration('MH12 AB 1234')).toBe(true);
    expect(isValidVehicleRegistration('DL3CAB1234')).toBe(true);
    expect(isValidVehicleRegistration('22 BH 1234 AA')).toBe(true);
    expect(isValidVehicleRegistration('MH12AB123')).toBe(false);
  });

  it('normalises and masks', () => {
    expect(normaliseIdNumber(' mh-14 2011 ')).toBe('MH142011');
    expect(maskIdNumber('ABCPE1234F')).toBe('•••• 234F');
    expect(maskIdNumber('AB1')).toBe('AB1');
  });
});

describe('dates', () => {
  it('formats DD/MM/YYYY while typing', () => {
    expect(formatDateInput('3')).toBe('3');
    expect(formatDateInput('3104')).toBe('31/04');
    expect(formatDateInput('31042031x9')).toBe('31/04/2031');
  });

  it('parses real dates only', () => {
    expect(parseDisplayDate('30/04/2031')).toBe('2031-04-30');
    expect(parseDisplayDate('1/2/2030')).toBe('2030-02-01');
    expect(parseDisplayDate('29/02/2028')).toBe('2028-02-29');
    expect(parseDisplayDate('29/02/2027')).toBeNull();
    expect(parseDisplayDate('31/04/2031')).toBeNull();
    expect(parseDisplayDate('2031-04-30')).toBeNull();
    expect(toDisplayDate('2031-04-30')).toBe('30/04/2031');
    expect(toDisplayDate(null)).toBe('');
  });

  it('counts days and classifies expiry', () => {
    const now = new Date(2026, 9, 1, 15, 30);
    expect(daysUntil('2026-10-01', now)).toBe(0);
    expect(daysUntil('2026-10-31', now)).toBe(30);
    expect(expiryStatus('2026-09-30', now)).toBe('expired');
    expect(expiryStatus('2026-11-15', now)).toBe('soon');
    expect(expiryStatus('2027-06-01', now)).toBe('valid');
  });
});
